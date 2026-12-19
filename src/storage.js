
import { kvs, WhereConditions } from '@forge/kvs';

const STORAGE_PREFIX = 'parallel:simulation';

function buildKey(projectKey, simulationId) {
    if (typeof projectKey !== 'string' || !/^[A-Z][A-Z0-9_]*$/.test(projectKey)) {
        throw new Error('A valid projectKey is required.');
    }

    if (typeof simulationId !== 'string' || !simulationId.trim()) {
        throw new Error('A valid simulationId is required.');
    }

    return `${STORAGE_PREFIX}:${projectKey}:${simulationId}`;
}

export async function saveSimulation(record) {
    if (!record || typeof record !== 'object') {
        throw new Error('A valid simulation record is required.');
    }

    const { projectKey, id } = record;

    const savedRecord = {
        ...record,
        projectKey,
        id,
        savedAt: new Date().toISOString(),
    };

    const key = buildKey(projectKey, id);

    await kvs.set(key, savedRecord);

    return savedRecord;
}

export async function getSimulation(projectKey, simulationId) {
    const key = buildKey(projectKey, simulationId);

    return await kvs.get(key);
}

export async function listProjectSimulations(projectKey) {
    if (typeof projectKey !== 'string' || !/^[A-Z][A-Z0-9_]*$/.test(projectKey)) {
        throw new Error('A valid projectKey is required.');
    }

    const prefix = `${STORAGE_PREFIX}:${projectKey}:`;
    const records = [];
    let cursor;

    do {
        let query = kvs.query()
            .where('key', WhereConditions.beginsWith(prefix))
            .limit(100);

        if (cursor) {
            query = query.cursor(cursor);
        }

        const page = await query.getMany();

        records.push(...(page.results || []));
        cursor = page.nextCursor;
    } while (cursor);

    return records
        .map(item => item.value)
        .sort((a, b) => new Date(b.savedAt) - new Date(a.savedAt));
}

export async function deleteSimulation(projectKey, simulationId) {
    const key = buildKey(projectKey, simulationId);

    await kvs.delete(key);

    return {
        success: true,
        projectKey,
        simulationId,
    };
}
