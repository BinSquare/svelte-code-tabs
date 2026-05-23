/**
 * mdsvex-containers — client-side code group tabs
 *
 * Upgrades consecutive <pre> elements into a tabbed interface. Works with
 * the containerPreprocess() Svelte preprocessor which injects hidden
 * <span class="cg-label"> elements before each code block to carry tab labels.
 *
 * Usage:
 *   import { upgradeCodeGroups } from './code-group';
 *
 *   onMount(() => upgradeCodeGroups(containerElement));
 *   afterNavigate(() => upgradeCodeGroups(containerElement));
 *
 * The function is idempotent — calling it multiple times on the same container
 * won't create duplicate tabs. Already-processed groups are marked with a
 * data attribute and skipped.
 *
 * @module
 */

/** Options for customizing the tab UI. */
export interface CodeGroupOptions {
	/** CSS class for the wrapper div. Default: 'cg-wrapper' */
	wrapperClass?: string;
	/** CSS class for the tab bar. Default: 'cg-tabs' */
	tabBarClass?: string;
	/** CSS class for individual tab buttons. Default: 'cg-tab' */
	tabClass?: string;
	/** CSS class for the active tab. Default: 'active' */
	activeClass?: string;
	/** CSS class for hidden label spans (must match preprocessor). Default: 'cg-label' */
	labelClass?: string;
	/** Map of language identifiers to display names. */
	languageLabels?: Record<string, string>;
}

const DEFAULT_LANG_LABELS: Record<string, string> = {
	typescript: 'TypeScript',
	python: 'Python',
	bash: 'Bash',
	javascript: 'JavaScript',
	json: 'JSON',
	toml: 'TOML',
	rust: 'Rust',
	shell: 'Shell',
	text: 'Text',
	go: 'Go',
	ruby: 'Ruby',
	java: 'Java',
	css: 'CSS',
	html: 'HTML',
	yaml: 'YAML',
	sql: 'SQL',
	swift: 'Swift',
	kotlin: 'Kotlin',
	cpp: 'C++',
	c: 'C'
};

/**
 * Find consecutive <pre> elements and wrap them in tabbed code groups.
 *
 * A "group" is two or more <pre> blocks separated only by whitespace,
 * HTML comments, or hidden label spans. Groups are detected by walking
 * the DOM tree — no special wrapper elements are needed in the HTML.
 */
export function upgradeCodeGroups(
	container: HTMLElement,
	options: CodeGroupOptions = {}
) {
	const {
		wrapperClass = 'cg-wrapper',
		tabBarClass = 'cg-tabs',
		tabClass = 'cg-tab',
		activeClass = 'active',
		labelClass = 'cg-label',
		languageLabels = DEFAULT_LANG_LABELS
	} = options;

	const pres = Array.from(container.querySelectorAll<HTMLPreElement>('pre'));
	if (pres.length === 0) return;

	// Find groups of consecutive pre elements
	const groups: HTMLPreElement[][] = [];
	let current: HTMLPreElement[] = [];

	for (const pre of pres) {
		if (current.length === 0) {
			current.push(pre);
			continue;
		}

		if (isAdjacent(current[current.length - 1], pre, labelClass)) {
			current.push(pre);
		} else {
			if (current.length >= 2) groups.push(current);
			current = [pre];
		}
	}
	if (current.length >= 2) groups.push(current);

	for (const group of groups) {
		// Skip already-processed groups
		if (group[0].parentElement?.classList.contains(wrapperClass)) continue;

		buildTabs(group, {
			wrapperClass,
			tabBarClass,
			tabClass,
			activeClass,
			labelClass,
			languageLabels
		});
	}
}

/**
 * Check if two elements are adjacent in the DOM, skipping whitespace,
 * comments, and label spans.
 */
function isAdjacent(a: Element, b: Element, labelClass: string): boolean {
	let node: Node | null = a.nextSibling;
	while (node) {
		if (node === b) return true;

		if (node.nodeType === Node.TEXT_NODE && node.textContent?.trim() === '') {
			node = node.nextSibling;
			continue;
		}

		if (node.nodeType === Node.COMMENT_NODE) {
			node = node.nextSibling;
			continue;
		}

		if (
			node instanceof HTMLElement &&
			node.classList.contains(labelClass)
		) {
			node = node.nextSibling;
			continue;
		}

		if (
			node instanceof HTMLElement &&
			node.tagName === 'P' &&
			node.textContent?.trim() === ''
		) {
			node = node.nextSibling;
			continue;
		}

		break;
	}
	return false;
}

/**
 * Extract the display label for a code block.
 *
 * Priority:
 * 1. data-label attribute on the <pre> element
 * 2. Hidden <span class="cg-label"> immediately before the <pre>
 * 3. Language name from the CSS class (e.g., language-typescript → TypeScript)
 * 4. Fallback: "Tab N"
 */
function getLabel(
	pre: HTMLPreElement,
	index: number,
	labelClass: string,
	languageLabels: Record<string, string>
): string {
	const attr = pre.getAttribute('data-label');
	if (attr) return attr.replace(/-/g, ' ');

	let prev: Node | null = pre.previousSibling;
	while (
		prev &&
		prev.nodeType === Node.TEXT_NODE &&
		prev.textContent?.trim() === ''
	) {
		prev = prev.previousSibling;
	}
	if (prev instanceof HTMLElement && prev.classList.contains(labelClass)) {
		const text = prev.textContent?.trim();
		if (text) return text;
	}

	for (const cls of pre.classList) {
		if (cls.startsWith('language-')) {
			const lang = cls.slice(9);
			return languageLabels[lang] || lang;
		}
	}

	return `Tab ${index + 1}`;
}

/**
 * Build a tabbed UI from a group of consecutive <pre> elements.
 */
function buildTabs(
	pres: HTMLPreElement[],
	opts: Required<
		Pick<
			CodeGroupOptions,
			| 'wrapperClass'
			| 'tabBarClass'
			| 'tabClass'
			| 'activeClass'
			| 'labelClass'
			| 'languageLabels'
		>
	>
) {
	const parent = pres[0].parentNode;
	if (!parent) return;

	// Read labels before DOM rearrangement (previousSibling changes after move)
	const labels = pres.map((pre, i) =>
		getLabel(pre, i, opts.labelClass, opts.languageLabels)
	);

	const wrapper = document.createElement('div');
	wrapper.className = opts.wrapperClass;

	const tabBar = document.createElement('div');
	tabBar.className = opts.tabBarClass;
	tabBar.setAttribute('role', 'tablist');

	pres.forEach((pre, i) => {
		const btn = document.createElement('button');
		btn.className = `${opts.tabClass}${i === 0 ? ` ${opts.activeClass}` : ''}`;
		btn.textContent = labels[i];
		btn.setAttribute('role', 'tab');
		btn.setAttribute('aria-selected', String(i === 0));

		btn.addEventListener('click', () => {
			tabBar
				.querySelectorAll(`.${opts.tabClass}`)
				.forEach((b) => {
					b.classList.remove(opts.activeClass);
					b.setAttribute('aria-selected', 'false');
				});
			btn.classList.add(opts.activeClass);
			btn.setAttribute('aria-selected', 'true');

			pres.forEach((p, j) => {
				p.style.display = j === i ? '' : 'none';
			});
		});

		tabBar.appendChild(btn);
	});

	wrapper.appendChild(tabBar);

	// Insert wrapper before the first pre
	parent.insertBefore(wrapper, pres[0]);

	// Move pre elements into wrapper, cleaning up label spans and whitespace
	for (const pre of pres) {
		while (pre.previousSibling && pre.previousSibling !== wrapper) {
			const prev = pre.previousSibling;
			if (
				prev.nodeType === Node.TEXT_NODE ||
				prev.nodeType === Node.COMMENT_NODE ||
				(prev instanceof HTMLElement &&
					prev.classList.contains(opts.labelClass))
			) {
				parent.removeChild(prev);
			} else {
				break;
			}
		}
		pre.style.border = 'none';
		pre.style.margin = '0';
		wrapper.appendChild(pre);
	}

	// Show only the first tab
	pres.forEach((pre, i) => {
		if (i > 0) pre.style.display = 'none';
	});
}
