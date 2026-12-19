
/**
 * PARALLEL - Jira Data Normalizer
 *
 * Converts Jira issues into a consistent internal format.
 * Maintains compatibility with the existing frontend.
 */

function normalizeText(value) {
    if (typeof value !== 'string') {
        return null;
    }

    const normalized = value.trim();
    return normalized.length > 0 ? normalized : null;
}

/**
 * Normalize Jira issue links.
 */
function normalizeIssueLinks(issueLinks) {
    if (!Array.isArray(issueLinks)) {
        return [];
    }

    return issueLinks
        .filter(link => link && typeof link === 'object')
        .map(link => {
            const type = link.type || {};

            if (link.outwardIssue) {
                return {
                    issueKey: normalizeText(link.outwardIssue.key),
                    direction: 'outward',
                    linkType: normalizeText(type.name),
                    description: normalizeText(type.outward),
                };
            }

            if (link.inwardIssue) {
                return {
                    issueKey: normalizeText(link.inwardIssue.key),
                    direction: 'inward',
                    linkType: normalizeText(type.name),
                    description: normalizeText(type.inward),
                };
            }

            return null;
        })
        .filter(link => link && link.issueKey);
}

/**
 * Normalize a single Jira issue.
 */
export function normalizeJiraIssue(issue) {
    if (
        !issue ||
        typeof issue !== 'object' ||
        !issue.key ||
        !issue.fields ||
        typeof issue.fields !== 'object'
    ) {
        throw new Error('Invalid Jira issue: missing key or fields.');
    }

    const fields = issue.fields;

    return {
        id: String(issue.id ?? issue.key),
        key: normalizeText(issue.key),

        projectKey: normalizeText(
            fields.project?.key
        ) ?? normalizeText(issue.key.split('-')[0]),

        summary: normalizeText(fields.summary),

        status: normalizeText(fields.status?.name),

        statusCategory: normalizeText(
            fields.status?.statusCategory?.key
        ),

        assignee: normalizeText(fields.assignee?.displayName),

        assigneeAccountId: normalizeText(
            fields.assignee?.accountId
        ),

        issueType: normalizeText(fields.issuetype?.name),

        priority: normalizeText(fields.priority?.name),

        created: normalizeText(fields.created),

        updated: normalizeText(fields.updated),

        dueDate: normalizeText(fields.duedate),

        // New dependency information
        issueLinks: normalizeIssueLinks(fields.issuelinks),
    };
}

/**
 * Normalize multiple Jira issues.
 */
export function normalizeJiraIssues(issues) {
    if (!Array.isArray(issues)) {
        throw new Error(
            'Invalid issues collection: expected an array.'
        );
    }

    return issues.map(normalizeJiraIssue);
}
