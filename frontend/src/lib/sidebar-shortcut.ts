const SIDEBAR_KEY = 'b'
const EDITABLE = 'input, textarea, select, [contenteditable="true"]'

/**
 * O atalho Ctrl/Cmd+B da sidebar do painel (DECISIONS.md #897), que o `ui/sidebar` chama pela linha
 * `// casa:` do `ui-patches.json`.
 *
 * O ouvinte do registry mora no `window`, então roda **depois** de quem está no caminho do evento. No
 * `RichEditor` o mesmo atalho é negrito: o Tiptap tratava a tecla e a sidebar fechava junto. Tecla já
 * tratada (`defaultPrevented`) ou digitada num campo editável fica com o campo. Desenho do lowcodejs
 * (`lib/sidebar-shortcut.ts`).
 */
export class SidebarShortcut {
  static matches(event: KeyboardEvent): boolean {
    if (event.key !== SIDEBAR_KEY) return false
    if (!event.metaKey && !event.ctrlKey) return false
    if (event.defaultPrevented) return false

    const target = event.target
    if (!(target instanceof HTMLElement)) return true
    if (target.isContentEditable) return false

    return target.closest(EDITABLE) === null
  }
}
