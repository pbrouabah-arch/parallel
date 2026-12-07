
/**
 * PARALLEL - Butterfly Moment Engine
 *
 * Stores the user's manually defined decision
 * and its two possible scenarios.
 */

function validateScenario(scenario, name) {
    if (
        !scenario ||
        typeof scenario !== 'object' ||
        typeof scenario.title !== 'string' ||
        !scenario.title.trim() ||
        !Array.isArray(scenario.changes)
    ) {
        throw new Error(`Invalid Universe ${name} scenario.`);
    }

    return {
        title: scenario.title.trim(),
        description:
            typeof scenario.description === 'string'
                ? scenario.description.trim()
                : '',
        changes: structuredClone(scenario.changes),
    };
}

export function createButterflyMoment(moment) {
    if (!moment || typeof moment !== 'object') {
        throw new Error('Invalid Butterfly Moment.');
    }

    if (
        typeof moment.title !== 'string' ||
        !moment.title.trim()
    ) {
        throw new Error('Moment title is required.');
    }

    if (
        typeof moment.description !== 'string' ||
        !moment.description.trim()
    ) {
        throw new Error('Decision description is required.');
    }

    if (
        typeof moment.reason !== 'string' ||
        !moment.reason.trim()
    ) {
        throw new Error('Decision reason is required.');
    }

    return {
        id: `moment-${Date.now()}`,
        title: moment.title.trim(),
        description: moment.description.trim(),
        reason: moment.reason.trim(),

        scenarios: {
            A: validateScenario(moment.scenarios?.A, 'A'),
            B: validateScenario(moment.scenarios?.B, 'B'),
        },

        createdAt: new Date().toISOString(),
    };
}
