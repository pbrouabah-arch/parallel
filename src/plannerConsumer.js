import api, { route } from '@forge/api';

import { normalizeJiraIssues } from './normalizer.js';
import { generateScenarioPlan } from './naturalLanguagePlanner.js';
import { updatePlannerJob, getPlannerJob } from './plannerJobs.js';

const ISSUE_FIELDS = [
    'summary',
    'status',
    'assignee',
    'issuetype',
    'priority',
    'created',
    'updated',
    'duedate',
    'issuelinks',
];

async function fetchProjectIssues(projectKey) {
    const allIssues = [];
    let nextPageToken = null;

    while (true) {
        const requestBody = {
            jql: `project = ${projectKey} ORDER BY created DESC`,
            maxResults: 50,
            fields: ISSUE_FIELDS,
        };

        if (nextPageToken) {
            requestBody.nextPageToken = nextPageToken;
        }

        const response = await api.asApp().requestJira(
            route`/rest/api/3/search/jql`,
            {
                method: 'POST',
                headers: {
                    Accept: 'application/json',
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(requestBody),
            }
        );

        if (!response.ok) {
            throw new Error(`Jira issues API returned ${response.status}`);
        }

        const data = await response.json();
        const pageIssues = Array.isArray(data.issues) ? data.issues : [];

        allIssues.push(...pageIssues);

        if (!data.nextPageToken || pageIssues.length === 0) {
            break;
        }

        nextPageToken = data.nextPageToken;
    }

    return normalizeJiraIssues(allIssues);
}

async function fetchProjectConfiguration(projectKey) {
    const requestOptions = {
        headers: { Accept: 'application/json' },
    };

    const [projectResponse, statusesResponse, prioritiesResponse] =
        await Promise.all([
            api.asApp().requestJira(
                route`/rest/api/3/project/${projectKey}/statuses`,
                requestOptions
            ),
            api.asApp().requestJira(
                route`/rest/api/3/status`,
                requestOptions
            ),
            api.asApp().requestJira(
                route`/rest/api/3/priority`,
                requestOptions
            ),
        ]);

    if (!projectResponse.ok || !statusesResponse.ok || !prioritiesResponse.ok) {
        throw new Error('Failed to retrieve Jira project configuration.');
    }

    const [projectStatuses, allStatuses, allPriorities] = await Promise.all([
        projectResponse.json(),
        statusesResponse.json(),
        prioritiesResponse.json(),
    ]);

    const projectStatusIds = new Set(
        projectStatuses.flatMap((issueType) =>
            Array.isArray(issueType.statuses)
                ? issueType.statuses.map((status) => String(status.id))
                : []
        )
    );

    return {
        statuses: allStatuses
            .filter((status) => projectStatusIds.has(String(status.id)))
            .map((status) => ({
                id: String(status.id),
                name: status.name,
                statusCategory: status.statusCategory?.key ?? '',
            })),
        priorities: allPriorities.map((priority) => ({
            id: String(priority.id),
            name: priority.name,
        })),
    };
}

export async function handler(event) {
    const { projectKey, decision, jobId } = event.body || {};

    if (!projectKey || !decision || !jobId) {
        console.error('Invalid planner event payload.');
        return;
    }

    try {
        const existingJob = await getPlannerJob(projectKey, jobId);

        if (!existingJob) {
            console.error('Planner job not found:', { projectKey, jobId });
            return;
        }

        if (existingJob.status === 'completed') {
            console.info('Planner job already completed:', { projectKey, jobId });
            return;
        }

        await updatePlannerJob(projectKey, jobId, {
            status: 'running',
        });

        const [issues, configuration] = await Promise.all([
            fetchProjectIssues(projectKey),
            fetchProjectConfiguration(projectKey),
        ]);

        const plan = await generateScenarioPlan({
            decision,
            projectData: {
                projectKey,
                issues,
                configuration,
            },
        });

        await updatePlannerJob(projectKey, jobId, {
            status: 'completed',
            result: plan,
        });

        console.info('Scenario planner job completed:', { projectKey, jobId });
    } catch (error) {
        console.error('Scenario planner consumer failed:', {
            projectKey,
            jobId,
            message: error.message,
        });

        try {
            await updatePlannerJob(projectKey, jobId, {
                status: 'failed',
                error: 'Unable to generate scenario plans. Please try again.',
            });
        } catch (storageError) {
            console.error('Failed to save planner job failure:', {
                projectKey,
                jobId,
                message: storageError.message,
            });
        }
    }
}