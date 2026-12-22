import { describe, expect, it } from 'vitest';
import { ChordBuffer, isChordPress, type KeyLike } from '../../src/debug/chord';
import { FLAG_KEY, SCENE_KEY, clearScene, readFlag, readSceneRaw, writeFlag, writeSceneRaw, type KeyValue } from '../../src/debug/8-1-storage';

const press = (over: Partial<KeyLike> = {}): KeyLike => ({
    key: 'h', ctrlKey: true, altKey: true, shiftKey: false, metaKey: false, repeat: false, ...over,
});

describe('chord key', () => {
    it('accepts Ctrl+Alt+H in either case', () => {
        expect(isChordPress(press())).toBe(true);
        expect(isChordPress(press({ key: 'H' }))).toBe(true);
    });

    it('rejects other keys, missing modifiers, Shift, Windows key, and auto-repeat', () => {
        expect(isChordPress(press({ key: 'd' }))).toBe(false);
        expect(isChordPress(press({ ctrlKey: false }))).toBe(false);
        expect(isChordPress(press({ altKey: false }))).toBe(false);
        expect(isChordPress(press({ shiftKey: true }))).toBe(false);
        expect(isChordPress(press({ metaKey: true }))).toBe(false);
        expect(isChordPress(press({ repeat: true }))).toBe(false);
    });
});

describe('ChordBuffer', () => {
    it('completes on the third press within 60 seconds', () => {
        const buf = new ChordBuffer();
        expect(buf.press(0)).toBe(false);
        expect(buf.press(20_000)).toBe(false);
        expect(buf.press(59_000)).toBe(true);
    });

    it('does not complete when the first and third presses are more than 60 seconds apart', () => {
        const buf = new ChordBuffer();
        expect(buf.press(0)).toBe(false);
        expect(buf.press(30_000)).toBe(false);
        expect(buf.press(60_001)).toBe(false);
    });

    it('clears after completing, so the next chord starts over', () => {
        const buf = new ChordBuffer();
        buf.press(0);
        buf.press(1);
        expect(buf.press(2)).toBe(true);
        expect(buf.press(3)).toBe(false);
    });
});

describe('storage helpers', () => {
    function memory(): KeyValue & { data: Map<string, string>; } {
        const data = new Map<string, string>();
        return {
            data,
            getItem: (k) => data.get(k) ?? null,
            setItem: (k, v) => void data.set(k, v),
            removeItem: (k) => void data.delete(k),
        };
    }

    it('stores the flag and the scene under their keys', () => {
        const kv = memory();
        writeFlag(kv, true);
        expect(kv.data.get(FLAG_KEY)).toBe('1');
        expect(readFlag(kv)).toBe(true);
        writeFlag(kv, false);
        expect(readFlag(kv)).toBe(false);

        writeSceneRaw(kv, '{"a":1}');
        expect(readSceneRaw(kv)).toBe('{"a":1}');
        clearScene(kv);
        expect(kv.data.has(SCENE_KEY)).toBe(false);
    });

    it('never throws when storage is unavailable', () => {
        const broken: KeyValue = {
            getItem: () => { throw new Error('denied'); },
            setItem: () => { throw new Error('denied'); },
            removeItem: () => { throw new Error('denied'); },
        };
        expect(() => writeFlag(broken, true)).not.toThrow();
        expect(readFlag(broken)).toBe(false);
        expect(readSceneRaw(null)).toBeNull();
        expect(() => clearScene(broken)).not.toThrow();
    });
});
