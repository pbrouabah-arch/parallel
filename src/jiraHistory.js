
/**
 * PARALLEL - Jira History Analyzer
 *
 * Extracts completed issue events from Jira changelog data.
 * This module is read-only.
 */

/**
 * Convert Jira changelog histories into completion events.
 *
 * Only transitions into the Done status category count.
 */
export function extractCompletionEvents(
    issueKey,
    changelog,
    doneStatusIds
) {
    if (
        typeof issueKey !== 'string' ||
        !issueKey.trim()
    ) {
        throw new Error('A valid issue key is required.');
    }

    if (!Array.isArray(changelog)) {
        throw new Error('Changelog must be an array.');
    }

    if (!Array.isArray(doneStatusIds)) {
        throw new Error('Done status IDs must be an array.');
    }

    const doneIds = new Set(
        doneStatusIds.map(String)
    );

    const events = [];

    for (const history of changelog) {
        if (
            !history ||
            typeof history.created !== 'string' ||
            !Array.isArray(history.items)
        ) {
            continue;
        }

        for (const item of history.items) {
            if (
                item.field !== 'status' ||
                !item.to
            ) {
                continue;
            }

            if (doneIds.has(String(item.to))) {
                events.push({
                    issueKey: issueKey.trim(),
                    completedAt: history.created,
                    statusId: String(item.to),
                });
            }
        }
    }

    return events;
}

/**
 * Combine completion events from multiple issues.
 */
export function collectCompletionEvents(issueHistories) {
    if (!Array.isArray(issueHistories)) {
        throw new Error('Issue histories must be an array.');
    }

    return issueHistories.flatMap((entry) =>
        extractCompletionEvents(
            entry.issueKey,
            entry.changelog,
            entry.doneStatusIds
        )
    );
}
