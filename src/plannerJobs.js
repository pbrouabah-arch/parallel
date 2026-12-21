import { kvs } from '@forge/kvs';

const PREFIX = 'parallel:planner-job';

function jobKey(projectKey, jobId) {
    return `${PREFIX}:${projectKey}:${jobId}`;
}

export async function createPlannerJob(projectKey, jobId) {
    const job = {
        id: jobId,
        projectKey,
        status: 'queued',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
    };

    await kvs.set(jobKey(projectKey, jobId), job);
    return job;
}

export async function updatePlannerJob(projectKey, jobId, updates) {
    const key = jobKey(projectKey, jobId);
    const current = await kvs.get(key);

    if (!current) {
        throw new Error('Planner job not found.');
    }

    const updated = {
        ...current,
        ...updates,
        updatedAt: new Date().toISOString(),
    };

    await kvs.set(key, updated);
    return updated;
}

export async function getPlannerJob(projectKey, jobId) {
    return await kvs.get(jobKey(projectKey, jobId));
}
