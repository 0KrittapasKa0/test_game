import { OggOpusDecoder, type OggOpusDecodedAudio } from 'ogg-opus-decoder';

// Only used on browsers without native Ogg Opus playback. Keep the compressed
// track for looping, but decode only a few seconds of stereo PCM at a time.
export async function playOpusLoop(url: string, output: GainNode, signal: AbortSignal) {
    if (signal.aborted) return;
    const response = await fetch(url, { signal, cache: 'force-cache' });
    if (!response.ok) throw new Error('Music request failed (' + response.status + ')');
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (signal.aborted) return;

    const ctx = output.context;
    const decoder = new OggOpusDecoder();
    const scheduled = new Set<AudioBufferSourceNode>();
    let nextStart = 0;

    function schedule({ channelData, samplesDecoded, sampleRate }: OggOpusDecodedAudio) {
        if (!samplesDecoded || signal.aborted) return;
        const buffer = ctx.createBuffer(channelData.length, samplesDecoded, sampleRate);
        channelData.forEach((channel, index) => buffer.getChannelData(index).set(channel));
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(output);
        source.onended = () => scheduled.delete(source);
        scheduled.add(source);
        nextStart = Math.max(nextStart, ctx.currentTime);
        source.start(nextStart);
        nextStart += buffer.duration;
    }

    const stop = () => {
        for (const source of scheduled) source.stop();
        scheduled.clear();
    };
    signal.addEventListener('abort', stop);
    try {
        await decoder.ready;
        const chunkSize = 32 * 1024;
        while (!signal.aborted) {
            const start = nextStart;
            for (let offset = 0; offset < bytes.length; offset += chunkSize) {
                // Use the audio clock so a suspended tab cannot accumulate buffers.
                while (!signal.aborted && nextStart - ctx.currentTime > 3) {
                    await new Promise(resolve => setTimeout(resolve, 500));
                }
                if (signal.aborted) return;
                schedule(await decoder.decode(bytes.subarray(offset, offset + chunkSize)));
            }
            schedule(await decoder.flush());
            if (nextStart === start && !signal.aborted) throw new Error('No audio in ' + url);
        }
    } finally {
        signal.removeEventListener('abort', stop);
        stop();
        decoder.free();
    }
}
