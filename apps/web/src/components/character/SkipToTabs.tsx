import { tabId, type TabId } from './tabs';

/**
 * The first stop of the sheet: a link, hidden until it has the focus, that
 * moves the focus to the open tab, past the sheet header (the back link, the
 * mode switch, the vitals and their steppers: more than a dozen stops in
 * Jogar). The page's own "Ir para o conteúdo" still leads to the sheet; this
 * one skips what is on it. It is fixed to the top of the screen (the page's
 * link sits at the top of the document), so it shows where the focus is, and
 * it stays above the pinned strip. The focus on a tab scrolls it into view
 * under the scroll padding the strip and the undo bar already set.
 */
export function SkipToTabs({ tab }: { tab: TabId }) {
  return (
    <a
      href={`#${tabId(tab)}`}
      className="skip-link sheet-skip"
      onClick={(event) => {
        event.preventDefault();
        document.getElementById(tabId(tab))?.focus();
      }}
    >
      Ir para as abas
    </a>
  );
}
