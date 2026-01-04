import { NextResponse } from 'next/server';
import { Client } from "@gradio/client";

interface BatchResult {
    text: string;
    sentiment: string;
    confidence: number;
    error?: string;
}

export async function POST(req: Request) {
    try {
        const { texts } = await req.json();

        if (!texts || !Array.isArray(texts) || texts.length === 0) {
            return NextResponse.json({ error: 'Please provide an array of texts.' }, { status: 400 });
        }

        // No limit - process any amount in chunks of 100

        // Connect to Gradio Space
        const client = await Client.connect("AnggaPuspa/aiboss-api");

        const results: BatchResult[] = [];
        const CHUNK_SIZE = 100; // Gradio batch limit

        // Process in chunks of 100
        for (let i = 0; i < texts.length; i += CHUNK_SIZE) {
            const chunk = texts.slice(i, i + CHUNK_SIZE);
            const chunkTexts = chunk.map((t: string) => (t || '').slice(0, 512));

            try {
                // Use batch endpoint - MUCH faster!
                const result = await client.predict("/predict_batch", {
                    texts_json: JSON.stringify(chunkTexts)
                });

                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const data = result.data as any[];
                const batchResults = data[0];

                if (batchResults.error) {
                    // If batch fails, add errors for all texts in chunk
                    chunk.forEach((text: string) => {
                        results.push({
                            text,
                            sentiment: 'error',
                            confidence: 0,
                            error: batchResults.error
                        });
                    });
                } else if (Array.isArray(batchResults)) {
                    // Success - map results to original texts
                    batchResults.forEach((r: { sentiment: string; confidence: number }, idx: number) => {
                        results.push({
                            text: chunk[idx] || '',
                            sentiment: r.sentiment,
                            confidence: r.confidence
                        });
                    });
                }
            } catch (chunkError: any) {
                // If chunk fails, add errors for all texts
                chunk.forEach((text: string) => {
                    results.push({
                        text,
                        sentiment: 'error',
                        confidence: 0,
                        error: chunkError.message
                    });
                });
            }
        }

        // Calculate summary
        const summary = {
            total: results.length,
            positive: results.filter(r => r.sentiment === 'positive').length,
            negative: results.filter(r => r.sentiment === 'negative').length,
            neutral: results.filter(r => r.sentiment === 'neutral').length,
            error: results.filter(r => r.sentiment === 'error').length
        };

        const percentages = {
            positive: ((summary.positive / summary.total) * 100).toFixed(1),
            negative: ((summary.negative / summary.total) * 100).toFixed(1),
            neutral: ((summary.neutral / summary.total) * 100).toFixed(1)
        };

        return NextResponse.json({
            results,
            summary,
            percentages
        });

    } catch (error: any) {
        console.error('Batch analysis error:', error);

        if (error.message?.includes('sleeping') || error.message?.includes('loading')) {
            return NextResponse.json(
                { error: 'Space is waking up. Please wait 30 seconds and try again.' },
                { status: 503 }
            );
        }

        return NextResponse.json(
            { error: `API Error: ${error.message || JSON.stringify(error)}` },
            { status: 500 }
        );
    }
}
