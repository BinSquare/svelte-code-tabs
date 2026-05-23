interface ContainerPreprocessOptions {
	/** CSS class for hidden label spans. Default: 'cg-label' */
	labelClass?: string;
	/** CSS class prefix for callout divs. Default: 'callout' */
	calloutClass?: string;
}

/**
 * Svelte preprocessor that converts VitePress-style `:::` directives
 * and `[Label]` code fence syntax for use with mdsvex.
 *
 * Place BEFORE mdsvex in the `preprocess` array.
 */
export function containerPreprocess(
	options?: ContainerPreprocessOptions
): import('svelte/compiler').PreprocessorGroup;
