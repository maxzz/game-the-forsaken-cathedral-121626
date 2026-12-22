// Roster: names, the four-player cap, host promotion, class uniqueness.
import type { ClassId } from './0-config';

export interface PlayerSlot {
    id: string;
    name: string;
    classId: ClassId;
}

export interface Session {
    players: PlayerSlot[]; // registration order; players[0] is the host
}

export const MAX_PLAYERS = 4;

export function createSession(): Session {
    return { players: [] };
}

export function hostId(session: Session): string | null {
    return session.players[0]?.id ?? null;
}

//---------------------------------------------------------------------------

/** Returns an error string, or null on success (mutates the session). */
export function addPlayer(session: Session, name: string, classId: ClassId, id: string): string | null {
    if (session.players.length >= MAX_PLAYERS) {
        return 'The party is full (4 acolytes).';
    }
    if (!name.trim()) {
        return 'Give the acolyte a name.';
    }
    if (session.players.some((p) => p.classId === classId)) {
        return 'That class is already taken.';
    }
    session.players.push({ id, name: name.trim(), classId });
    return null;
}

/** Removing the first name promotes the next one to host automatically. */
export function removePlayer(session: Session, id: string): void {
    session.players = session.players.filter((p) => p.id !== id);
}

export function setPlayerClass(session: Session, id: string, classId: ClassId): string | null {
    const p = session.players.find((x) => x.id === id);
    if (!p) {
        return 'No such acolyte.';
    }
    if (session.players.some((x) => x.id !== id && x.classId === classId)) return 'That class is already taken.';
    p.classId = classId;
    return null;
}
