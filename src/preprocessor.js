/**
 * Svelte preprocessor that converts VitePress-style container directives
 * into HTML that mdsvex and SvelteKit can render.
 *
 * Must be placed BEFORE mdsvex in the `preprocess` array so it transforms
 * the raw markdown before mdsvex parses code fences.
 *
 * Supported directives:
 *
 *   ::: code-group     — groups consecutive code blocks into tabs
 *   ::: tip Title      — callout block with green left border
 *   ::: warning Title  — callout block with amber left border
 *   ::: info Title     — callout block with blue left border
 *   :::                — closes the nearest open directive
 *
 * Code fence labels (`[Label]` after the language) are extracted and
 * injected as hidden `<span>` elements that the client-side tab builder
 * reads from the DOM.
 *
 * @param {Object} [options]
 * @param {string} [options.labelClass='cg-label']    CSS class for hidden label spans
 * @param {string} [options.calloutClass='callout']   CSS class prefix for callout divs
 * @returns {import('svelte/compiler').PreprocessorGroup}
 */
export function containerPreprocess(options = {}) {
	const labelClass = options.labelClass || 'cg-label';
	const calloutClass = options.calloutClass || 'callout';

	return {
		markup({ content, filename }) {
			if (!filename || !filename.endsWith('.md')) return;

			let code = content;

			// Extract [Label] from code fences into hidden span markers.
			// A blank line between the span and the fence ensures mdsvex
			// treats the fence as markdown (not raw HTML).
			code = code.replace(
				/^```(\w+)\s+\[([^\]]+)\]\s*$/gm,
				(_, lang, label) =>
					`<span class="${labelClass}" hidden>${label.trim()}</span>\n\n\`\`\`${lang}`
			);

			// Track container nesting so closing ::: maps to the right type.
			const lines = code.split('\n');
			/** @type {string[]} */
			const stack = [];
			/** @type {string[]} */
			const result = [];

			for (const line of lines) {
				const trimmed = line.trim();

				if (trimmed === '::: code-group') {
					stack.push('code-group');
					result.push('');
				} else if (/^::: (tip|warning|info)/.test(trimmed)) {
					const match = trimmed.match(/^::: (tip|warning|info)\s*(.*)$/);
					if (match) {
						const type = match[1];
						const title = match[2]?.trim() || type.toUpperCase();
						stack.push('callout');
						result.push(
							`<div class="${calloutClass} ${calloutClass}-${type}">` +
							`<p class="${calloutClass}-title">${title}</p>`
						);
					} else {
						result.push(line);
					}
				} else if (trimmed === ':::') {
					const container = stack.pop();
					result.push(container === 'callout' ? '</div>' : '');
				} else {
					result.push(line);
				}
			}

			code = result.join('\n');

			if (code !== content) {
				return { code };
			}
		}
	};
}
