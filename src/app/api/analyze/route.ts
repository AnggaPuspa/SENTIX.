import { NextResponse } from 'next/server';
import { Client } from "@gradio/client";

export async function POST(req: Request) {
    try {
        const { text } = await req.json();

        if (!text || typeof text !== 'string') {
            return NextResponse.json({ error: 'Please provide text to analyze.' }, { status: 400 });
        }

        // Connect to Gradio Space
        const client = await Client.connect("AnggaPuspa/aiboss-api");

        // Send prediction request
        const result = await client.predict("/predict", {
            text: text
        });

        // Extract result (Gradio returns { data: [ result ] })
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const data = result.data as any[];
        const analysisResult = data[0] as {
            sentiment: string;
            confidence: number;
            details: Array<{ label: string; score: number }>;
        };

        return NextResponse.json({
            sentiment: analysisResult.sentiment,
            confidence: analysisResult.confidence,
            details: analysisResult.details
        });

    } catch (error: any) {
        console.error('Analysis error:', error);

        // Check for Space sleeping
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
