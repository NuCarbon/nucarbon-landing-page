// Fills the server-rendered results markup (components/calculator/results) with a new result.
import type { CalculationResult } from '../../lib/calculator/calculate';
import { formatCo2e, formatInteger, formatTonnes } from '../../lib/format';
import { requireElement, setText } from '../dom';

export function renderResults(root: HTMLElement, result: CalculationResult): void {
  setText(root, '[data-total]', formatTonnes(result.total));
  setText(root, '[data-trees]', formatInteger(result.trees));
  setText(root, '[data-attention-title]', result.attention.title);
  setText(root, '[data-attention-description]', result.attention.description);

  for (const { id, tonnes, percentage } of result.categories) {
    const row = requireElement(root, `[data-category="${id}"]`);
    setText(row, '[data-category-value]', formatCo2e(tonnes));
    setText(row, '[data-category-share]', `, ${Math.round(percentage)}%`);
    const bar = requireElement(row, '[data-category-bar]');
    bar.style.setProperty('--bar-width', `${percentage}%`);
    bar.classList.toggle('category-breakdown__bar--largest', id === result.largestCategory);
  }

  // Show the current tips, in order, and hide the rest.
  const list = requireElement(root, '[data-tips-list]');
  list.querySelectorAll<HTMLElement>('[data-tip]').forEach((item) => {
    item.hidden = true;
  });
  for (const tip of result.tips) {
    const item = requireElement(list, `[data-tip="${tip.id}"]`);
    setText(item, '[data-tip-title]', tip.title);
    setText(item, '[data-tip-description]', tip.description);
    item.hidden = false;
    list.append(item);
  }
  requireElement(root, '[data-tips-section]').hidden = result.tips.length === 0;
}
