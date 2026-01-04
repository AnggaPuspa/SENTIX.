"""
SENTIX Local Scraper Server v2.0
================================
Server lokal dengan SSE (Server-Sent Events) untuk real-time log streaming.

Usage:
    pip install flask flask-cors TikTokApi playwright
    playwright install chromium
    python server.py
"""

from flask import Flask, request, jsonify, Response
from flask_cors import CORS
from TikTokApi import TikTokApi
import asyncio
import re
import os
import json
import random
import queue
import threading
from datetime import datetime

app = Flask(__name__)
CORS(app, resources={r"/*": {"origins": "*"}})

# =============================================================================
# LOAD CONFIG
# =============================================================================

CONFIG_FILE = os.path.join(os.path.dirname(__file__), 'config.json')

def load_config():
    default_config = {
        "ms_token": "",
        "max_comments": 500,
        "headless": False,
        "browser": "chromium"
    }
    if os.path.exists(CONFIG_FILE):
        with open(CONFIG_FILE, 'r') as f:
            config = json.load(f)
            return {**default_config, **config}
    return default_config

config = load_config()

# =============================================================================
# HELPER FUNCTIONS
# =============================================================================

def extract_video_id(url_or_id: str) -> str:
    if url_or_id.isdigit():
        return url_or_id
    patterns = [
        r'/video/(\d+)',
        r'/v/(\d+)',
        r'vm\.tiktok\.com/(\w+)',
    ]
    for pattern in patterns:
        match = re.search(pattern, url_or_id)
        if match:
            return match.group(1)
    return url_or_id

# =============================================================================
# SCRAPER WITH CALLBACK FOR REAL-TIME LOGS
# =============================================================================

async def fetch_batch(api, video, cursor, batch_size):
    batch_comments = []
    async for comment in video.comments(count=batch_size, cursor=cursor):
        raw = comment.as_dict
        comment_id = raw.get("cid", "")
        author = raw.get("user", {})
        data = {
            "comment_id": comment_id,
            "text": raw.get("text", ""),
            "likes_count": raw.get("digg_count", 0),
            "reply_count": raw.get("reply_comment_total", 0),
            "create_time": raw.get("create_time", 0),
            "author_username": author.get("unique_id", ""),
            "author_nickname": author.get("nickname", ""),
        }
        batch_comments.append(data)
        if len(batch_comments) >= batch_size:
            break
    return batch_comments

async def scrape_with_callback(video_id: str, max_count: int, ms_token: str, log_callback):
    """Scrape with real-time log callback for SSE streaming."""
    comments = []
    cursor = 0
    existing_ids = set()
    token = ms_token
    
    if not token:
        log_callback("error", "ms_token not provided!")
        return comments
    
    log_callback("log", f"[SCRAPE] Starting scrape for video: {video_id}")
    log_callback("log", f"[SCRAPE] Max comments: {max_count}")
    log_callback("log", f"[SCRAPE] ms_token: {token[:20]}...")
    
    max_retries = 5
    retry_count = 0
    
    while len(comments) < max_count and retry_count < max_retries:
        log_callback("log", f"[SESSION] Starting browser session (attempt {retry_count + 1}/{max_retries})...")
        session_failed = False
        
        try:
            async with TikTokApi() as api:
                await api.create_sessions(
                    ms_tokens=[token],
                    num_sessions=1,
                    sleep_after=5,
                    headless=config.get("headless", False),
                    browser=config.get("browser", "chromium")
                )
                
                video = api.video(id=video_id)
                consecutive_empty = 0
                
                while len(comments) < max_count:
                    log_callback("log", f"  [FETCH] Cursor: {cursor} | Got: {len(comments)}/{max_count}")
                    
                    try:
                        batch_size = random.choice([40, 50, 60])
                        batch_data = await asyncio.wait_for(
                            fetch_batch(api, video, cursor, batch_size),
                            timeout=30
                        )
                        
                        if not batch_data:
                            log_callback("log", "  [EMPTY] Got 0 comments")
                            consecutive_empty += 1
                            if consecutive_empty >= 2:
                                log_callback("log", "  [END] No more comments available")
                                return comments
                            raise Exception("Empty Response")
                        else:
                            consecutive_empty = 0
                        
                        for c in batch_data:
                            if c["comment_id"] not in existing_ids:
                                comments.append(c)
                                existing_ids.add(c["comment_id"])
                        
                        log_callback("ok", f"  [OK] Got {len(batch_data)} items, total: {len(comments)}")
                        cursor += len(batch_data)
                        
                        delay = random.uniform(2, 4)
                        await asyncio.sleep(delay)
                        
                    except asyncio.TimeoutError:
                        log_callback("error", "  [TIMEOUT] Request timed out")
                        session_failed = True
                        break
                    except Exception as e:
                        log_callback("error", f"  [ERROR] {str(e)}")
                        session_failed = True
                        break
                        
        except Exception as e:
            log_callback("error", f"[SESSION ERROR] {e}")
            session_failed = True
        
        if session_failed:
            retry_count += 1
            if retry_count >= max_retries:
                log_callback("warn", f"[AUTO-STOP] Max retries ({max_retries}) reached. Proceeding with {len(comments)} comments...")
            else:
                wait_time = random.uniform(8, 15)
                log_callback("warn", f"[COOLDOWN] Waiting {wait_time:.1f}s before retry ({retry_count}/{max_retries})...")
                await asyncio.sleep(wait_time)
        else:
            break
    
    if len(comments) > 0:
        log_callback("done", f"[DONE] Scraped {len(comments)} comments successfully!")
    else:
        log_callback("done", "[DONE] No comments collected.")
    
    return comments

# =============================================================================
# SSE STREAMING ENDPOINT
# =============================================================================

@app.route('/scrape-stream', methods=['GET'])
def scrape_stream():
    """SSE endpoint for real-time scraping with log streaming."""
    url = request.args.get('url', '')
    ms_token = request.args.get('ms_token', '')
    max_comments = min(int(request.args.get('max_comments', 500)), 500)
    
    if not url:
        return jsonify({"error": "URL is required"}), 400
    if not ms_token:
        return jsonify({"error": "ms_token is required"}), 400
    
    video_id = extract_video_id(url)
    if not video_id:
        return jsonify({"error": "Invalid TikTok URL"}), 400
    
    def generate():
        log_queue = queue.Queue()
        result_holder = {"comments": [], "error": None}
        
        def log_callback(log_type, message):
            print(message)  # Still print to terminal
            log_queue.put({"type": log_type, "message": message})
        
        def run_scraper():
            loop = asyncio.new_event_loop()
            asyncio.set_event_loop(loop)
            try:
                comments = loop.run_until_complete(
                    scrape_with_callback(video_id, max_comments, ms_token, log_callback)
                )
                result_holder["comments"] = comments
            except Exception as e:
                result_holder["error"] = str(e)
            finally:
                log_queue.put(None)  # Signal completion
                loop.close()
        
        # Start scraper in background thread
        thread = threading.Thread(target=run_scraper)
        thread.start()
        
        # Stream logs as SSE
        while True:
            try:
                item = log_queue.get(timeout=120)
                if item is None:
                    break
                yield f"data: {json.dumps(item)}\n\n"
            except queue.Empty:
                yield f"data: {json.dumps({'type': 'ping', 'message': 'keepalive'})}\n\n"
        
        thread.join()
        
        # Send final result
        texts = [c["text"] for c in result_holder["comments"] if c["text"].strip()]
        final_result = {
            "type": "result",
            "success": len(texts) > 0,
            "video_id": video_id,
            "count": len(texts),
            "texts": texts,
            "comments": result_holder["comments"],
            "error": result_holder["error"]
        }
        yield f"data: {json.dumps(final_result)}\n\n"
    
    return Response(generate(), mimetype='text/event-stream', headers={
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'Access-Control-Allow-Origin': '*'
    })

# =============================================================================
# HEALTH CHECK
# =============================================================================

@app.route('/health', methods=['GET'])
def health_check():
    return jsonify({
        "status": "ok",
        "message": "SENTIX Local Scraper v2.0 (SSE)",
        "version": "2.0.0"
    })

# =============================================================================
# MAIN
# =============================================================================

if __name__ == '__main__':
    print("╔══════════════════════════════════════════════════════════╗")
    print("║       SENTIX Local Scraper Server v2.0 (SSE)             ║")
    print("╠══════════════════════════════════════════════════════════╣")
    print("║  Server: http://localhost:5000                           ║")
    print("║  Supports real-time log streaming via SSE                ║")
    print("╚══════════════════════════════════════════════════════════╝\n")
    
    app.run(host='0.0.0.0', port=5000, debug=False, threaded=True)
