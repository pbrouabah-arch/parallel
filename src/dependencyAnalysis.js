
/**
 * PARALLEL - Dependency Analysis Engine
 *
 * Analyzes relationships and blocking dependencies
 * between Jira issues.
 *
 * Read-only: never modifies Jira or source issues.
 */

function normalizeText(value) {
    return typeof value === 'string'
        ? value.trim().toLowerCase()
        : '';
}

function isCompleted(issue) {
    const category = normalizeText(issue.statusCategory);

    if (category === 'done') {
        return true;
    }

    const status = normalizeText(issue.status);

    return [
        'done',
        'closed',
        'resolved',
        'finished',
        'completed',
    ].includes(status);
}

function isBlockingLink(link) {
    const description = normalizeText(link.description);

    return (
        description === 'blocks' ||
        (
            link.direction === 'outward' &&
            normalizeText(link.linkType) === 'blocks'
        )
    );
}

function isBlockedByLink(link) {
    const description = normalizeText(link.description);

    return (
        description === 'is blocked by' ||
        (
            link.direction === 'inward' &&
            normalizeText(link.linkType) === 'blocks'
        )
    );
}

/**
 * Analyze dependencies between project issues.
 */
export function analyzeDependencies(projectData) {
    if (
        !projectData ||
        !Array.isArray(projectData.issues)
    ) {
        throw new Error(
            'Invalid project data: expected an issues array.'
        );
    }

    const issues = projectData.issues;

    const issueMap = new Map(
        issues.map(issue => [issue.key, issue])
    );

    const dependencies = [];
    const blockedIssues = [];
    const blockingIssues = [];

    for (const issue of issues) {
        const links = Array.isArray(issue.issueLinks)
            ? issue.issueLinks
            : [];

        for (const link of links) {
            if (!link || !link.issueKey) {
                continue;
            }

            const relatedIssue = issueMap.get(link.issueKey);

            const dependency = {
                sourceIssue: issue.key,
                targetIssue: link.issueKey,
                linkType: link.linkType,
                direction: link.direction,
                description: link.description,
                relatedIssueFound: Boolean(relatedIssue),
            };

            dependencies.push(dependency);

            if (isBlockingLink(link)) {
                blockingIssues.push({
                    issueKey: issue.key,
                    blockedIssueKey: link.issueKey,
                    blockerCompleted: isCompleted(issue),
                    blockedIssueFound: Boolean(relatedIssue),
                });
            }

            if (isBlockedByLink(link)) {
                blockedIssues.push({
                    issueKey: issue.key,
                    blockedByIssueKey: link.issueKey,
                    blockerCompleted: relatedIssue
                        ? isCompleted(relatedIssue)
                        : null,
                    blockerFound: Boolean(relatedIssue),
                });
            }
        }
    }

    const unresolvedDependencies = blockedIssues.filter(
        item =>
            item.blockerFound &&
            item.blockerCompleted === false
    );

    const missingLinkedIssues = dependencies.filter(
        item => !item.relatedIssueFound
    );

    const blockingCounts = {};

    for (const item of blockingIssues) {
        blockingCounts[item.issueKey] =
            (blockingCounts[item.issueKey] || 0) + 1;
    }

    const criticalDependencies = Object.entries(blockingCounts)
        .map(([issueKey, blockedCount]) => ({
            issueKey,
            blockedCount,
        }))
        .sort((a, b) => b.blockedCount - a.blockedCount);

    return {
        projectKey: projectData.projectKey ?? null,

        summary: {
            totalDependencies: dependencies.length,
            totalBlockedIssues: blockedIssues.length,
            totalBlockingIssues: blockingIssues.length,
            unresolvedDependencies: unresolvedDependencies.length,
            missingLinkedIssues: missingLinkedIssues.length,
        },

        dependencies,
        blockedIssues,
        blockingIssues,
        unresolvedDependencies,
        missingLinkedIssues,
        criticalDependencies,
    };
}
