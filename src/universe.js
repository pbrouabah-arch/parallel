
/**
 * PARALLEL - Universe Engine
 *
 * Creates two independent scenarios
 * from the same original Jira baseline.
 */

function cloneProjectData(projectData) {
    if (
        !projectData ||
        typeof projectData !== 'object' ||
        Array.isArray(projectData)
    ) {
        throw new Error('Invalid project data.');
    }

    return structuredClone(projectData);
}

function validateProjectData(projectData) {
    if (
        !projectData ||
        typeof projectData.projectKey !== 'string' ||
        !Array.isArray(projectData.issues)
    ) {
        throw new Error('Invalid project snapshot.');
    }

    if (!/^[A-Z][A-Z0-9_]*$/.test(projectData.projectKey)) {
        throw new Error('Invalid project key.');
    }
}

export function createUniverses(projectData, butterflyMoment = null) {
    validateProjectData(projectData);

    const universeAData = cloneProjectData(projectData);
    const universeBData = cloneProjectData(projectData);

    return {
        baseline: cloneProjectData(projectData),

        universeA: {
            id: 'A',
            name: 'Universe A',
            description: 'First possible project future.',
            scenario: butterflyMoment?.scenarios.A ?? null,
            data: universeAData,
        },

        universeB: {
            id: 'B',
            name: 'Universe B',
            description: 'Second possible project future.',
            scenario: butterflyMoment?.scenarios.B ?? null,
            data: universeBData,
        },
    };
}
