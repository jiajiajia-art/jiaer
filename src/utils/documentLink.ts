export type DocumentLinkScene = 'create' | 'hosted-games';

export interface DocumentLinkDocument {
    slug: string;
    title: string;
}

export type ResolvedDocumentLink =
    | { type: 'anchor'; hash: string }
    | { type: 'external'; href: string }
    | { type: 'document'; slug: string; scene: DocumentLinkScene; hash: string }
    | { type: 'invalid'; href: string };

const DEFAULT_SCENE: DocumentLinkScene = 'create';
const DOCUMENT_SCENES = new Set<DocumentLinkScene>(['create', 'hosted-games']);

const decodePart = (value: string): string => {
    try {
        return decodeURIComponent(value);
    } catch {
        return value;
    }
};

const normalizeScene = (value: string | null | undefined, fallback: DocumentLinkScene): DocumentLinkScene => (
    value && DOCUMENT_SCENES.has(value as DocumentLinkScene)
        ? value as DocumentLinkScene
        : fallback
);

const normalizeDocumentName = (value: string): string => {
    const decoded = decodePart(value).trim().replace(/\\/g, '/');
    const basename = decoded.split('/').pop() || decoded;
    return basename.replace(/\.(?:md|markdown)$/i, '');
};

const normalizeForComparison = (value: string): string => normalizeDocumentName(value).toLocaleLowerCase();

export const isExternalDocumentLink = (href: string): boolean => {
    const value = String(href || '').trim();
    return value.startsWith('//') || /^[a-z][a-z\d+.-]*:/i.test(value);
};

export function resolveDocumentLink(
    href: string,
    documents: DocumentLinkDocument[],
    currentScene: DocumentLinkScene = DEFAULT_SCENE,
): ResolvedDocumentLink {
    const rawHref = String(href || '').trim();
    if (!rawHref) return { type: 'invalid', href: rawHref };
    if (rawHref.startsWith('#')) return { type: 'anchor', hash: rawHref };
    if (isExternalDocumentLink(rawHref)) return { type: 'external', href: rawHref };

    let url: URL;
    try {
        url = new URL(rawHref, 'https://funloom.invalid');
    } catch {
        return { type: 'invalid', href: rawHref };
    }

    const scene = normalizeScene(url.searchParams.get('scene'), currentScene);
    const path = decodePart(url.pathname).replace(/^\/+|\/+$/g, '');
    const querySlug = url.searchParams.get('slug');
    const pathSlug = path && !path.endsWith('/document') ? path.split('/').pop() || '' : '';
    const requestedName = normalizeDocumentName(querySlug || pathSlug);
    if (!requestedName) return { type: 'invalid', href: rawHref };

    const requestedComparison = normalizeForComparison(requestedName);
    const match = documents.find((document) => (
        normalizeForComparison(document.slug) === requestedComparison
        || normalizeForComparison(document.title) === requestedComparison
    ));

    return {
        type: 'document',
        slug: match?.slug || requestedName,
        scene,
        hash: url.hash || '',
    };
}
