import { LitElement, css, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import type { HomeAssistant } from '../types';

const CHAR_KEYCODE_MAP: Record<string, string> = {
  ' ': 'KEYCODE_SPACE',
  '.': 'KEYCODE_PERIOD',
  ',': 'KEYCODE_COMMA',
  '-': 'KEYCODE_MINUS',
  '=': 'KEYCODE_EQUALS',
  '/': 'KEYCODE_SLASH',
  '\\': 'KEYCODE_BACKSLASH',
  ';': 'KEYCODE_SEMICOLON',
  "'": 'KEYCODE_APOSTROPHE',
  '@': 'KEYCODE_AT',
  '+': 'KEYCODE_PLUS',
  '*': 'KEYCODE_STAR',
  '#': 'KEYCODE_POUND',
  '[': 'KEYCODE_LEFT_BRACKET',
  ']': 'KEYCODE_RIGHT_BRACKET',
  '`': 'KEYCODE_GRAVE',
};

function textToKeycodes(input: string): string[] {
  const codes: string[] = [];
  for (const ch of input) {
    if (/^[a-zA-Z0-9]$/.test(ch)) {
      codes.push(`KEYCODE_${ch.toUpperCase()}`);
    } else if (ch in CHAR_KEYCODE_MAP) {
      codes.push(CHAR_KEYCODE_MAP[ch]);
    }
  }
  return codes;
}

@customElement('atgr-keyboard-dialog')
export class AtgrKeyboardDialog extends LitElement {
  @property({ attribute: false }) hass?: HomeAssistant;
  @property({ type: String }) remoteEntity = '';
  @property({ type: String }) entityId = '';
  @property({ type: Boolean }) open = false;

  @state() private text = '';
  @state() private errorMsg = '';

  private close(): void {
    this.errorMsg = '';
    this.dispatchEvent(new CustomEvent('atgr-close', { bubbles: true, composed: true }));
  }

  private async submit(e?: Event): Promise<void> {
    e?.preventDefault();
    const val = this.text;
    if (!val.trim() || !this.hass) return;
    this.errorMsg = '';

    const services = (this.hass as unknown as {
      services?: Record<string, Record<string, unknown>>;
    }).services;
    const hasAdb = Boolean(this.entityId && services?.androidtv?.adb_command);

    if (hasAdb) {
      const escaped = val.replace(/'/g, "'\\''").replace(/ /g, '%s');
      await this.hass.callService(
        'androidtv',
        'adb_command',
        { command: `input text '${escaped}'` },
        { entity_id: this.entityId },
      );
      this.text = '';
      this.close();
      return;
    }

    if (!this.remoteEntity) return;
    const keycodes = textToKeycodes(val);
    if (keycodes.length === 0) {
      this.errorMsg = 'Only ASCII letters, numbers, and basic symbols are supported without Android TV (ADB).';
      return;
    }

    await this.hass.callService(
      'remote',
      'send_command',
      { command: keycodes },
      { entity_id: this.remoteEntity },
    );
    this.text = '';
    this.close();
  }

  render() {
    if (!this.open) return nothing;

    return html`
      <div class="backdrop" @click=${this.close}>
        <div class="dialog" @click=${(e: Event) => e.stopPropagation()}>
          <div class="header">
            <span>Send Text</span>
            <button type="button" class="close-btn" @click=${this.close}>
              <ha-icon icon="mdi:close"></ha-icon>
            </button>
          </div>

          <form @submit=${this.submit}>
            <input
              type="text"
              class="text-input"
              .value=${this.text}
              placeholder="Enter text to send to TV..."
              @input=${(e: Event) => {
                this.text = (e.target as HTMLInputElement).value;
                if (this.errorMsg) this.errorMsg = '';
              }}
            />

            ${this.errorMsg ? html`<div class="error-msg">${this.errorMsg}</div>` : nothing}

            <div class="actions">
              <button type="button" class="btn secondary" @click=${this.close}>
                Cancel
              </button>
              <button type="submit" class="btn primary" ?disabled=${!this.text.trim()}>
                Send
              </button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  static styles = css`
    .backdrop {
      position: fixed;
      inset: 0;
      z-index: 999;
      background: rgba(0, 0, 0, 0.55);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 16px;
    }

    .dialog {
      width: 100%;
      max-width: 380px;
      border-radius: 18px;
      padding: 18px;
      background: var(--card-background-color, #1e1e1e);
      color: var(--primary-text-color, #ffffff);
      box-shadow: 0 12px 36px rgba(0, 0, 0, 0.45);
      box-sizing: border-box;
    }

    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 16px;
      font-weight: 600;
      margin-bottom: 14px;
    }

    .close-btn {
      appearance: none;
      border: none;
      background: transparent;
      color: inherit;
      cursor: pointer;
      padding: 4px;
      border-radius: 50%;
    }

    .text-input {
      width: 100%;
      box-sizing: border-box;
      padding: 10px 12px;
      border-radius: 10px;
      border: 1px solid rgba(128, 128, 128, 0.35);
      background: var(--secondary-background-color, #2a2a2a);
      color: inherit;
      font-size: 14px;
      outline: none;
      margin-bottom: 14px;
    }

    .error-msg {
      color: #ff6b6b;
      font-size: 12px;
      margin: -6px 0 12px;
      line-height: 1.4;
    }

    .actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
    }

    .btn {
      padding: 8px 16px;
      border-radius: 10px;
      border: none;
      font-size: 14px;
      font-weight: 500;
      cursor: pointer;
    }

    .btn.secondary {
      background: rgba(128, 128, 128, 0.2);
      color: inherit;
    }

    .btn.primary {
      background: var(--primary-color, #03a9f4);
      color: #ffffff;
    }

    .btn:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }
  `;
}

@customElement('atgr-source-dialog')
export class AtgrSourceDialog extends LitElement {
  @property({ attribute: false }) hass?: HomeAssistant;
  @property({ type: String }) entityId = '';
  @property({ type: Boolean }) open = false;

  private close(): void {
    this.dispatchEvent(new CustomEvent('atgr-close', { bubbles: true, composed: true }));
  }

  private async selectSource(source: string): Promise<void> {
    if (!this.hass || !this.entityId) return;
    await this.hass.callService(
      'media_player',
      'select_source',
      { source },
      { entity_id: this.entityId },
    );
    this.close();
  }

  render() {
    if (!this.open) return nothing;
    const entity = this.hass && this.entityId ? this.hass.states[this.entityId] : undefined;
    const sources = entity?.attributes.source_list ?? [];
    const current = entity?.attributes.source;

    return html`
      <div class="backdrop" @click=${this.close}>
        <div class="dialog" @click=${(e: Event) => e.stopPropagation()}>
          <div class="header">
            <span>Select Source / App</span>
            <button type="button" class="close-btn" @click=${this.close}>
              <ha-icon icon="mdi:close"></ha-icon>
            </button>
          </div>

          <div class="list">
            ${sources.length === 0
              ? html`<div class="empty">No sources available on ${this.entityId || 'entity'}</div>`
              : sources.map(
                  (src) => html`
                    <button
                      type="button"
                      class="source-item ${src === current ? 'active' : ''}"
                      @click=${() => this.selectSource(src)}
                    >
                      <span>${src}</span>
                      ${src === current
                        ? html`<ha-icon icon="mdi:check"></ha-icon>`
                        : nothing}
                    </button>
                  `,
                )}
          </div>
        </div>
      </div>
    `;
  }

  static styles = css`
    .backdrop {
      position: fixed;
      inset: 0;
      z-index: 999;
      background: rgba(0, 0, 0, 0.55);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 16px;
    }

    .dialog {
      width: 100%;
      max-width: 360px;
      max-height: 75vh;
      display: flex;
      flex-direction: column;
      border-radius: 18px;
      padding: 18px;
      background: var(--card-background-color, #1e1e1e);
      color: var(--primary-text-color, #ffffff);
      box-shadow: 0 12px 36px rgba(0, 0, 0, 0.45);
      box-sizing: border-box;
    }

    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 16px;
      font-weight: 600;
      margin-bottom: 12px;
    }

    .close-btn {
      appearance: none;
      border: none;
      background: transparent;
      color: inherit;
      cursor: pointer;
      padding: 4px;
      border-radius: 50%;
    }

    .list {
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .source-item {
      appearance: none;
      border: none;
      border-radius: 12px;
      padding: 10px 14px;
      background: var(--secondary-background-color, #2a2a2a);
      color: inherit;
      font-size: 14px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      cursor: pointer;
      text-align: left;
    }

    .source-item.active {
      background: var(--primary-color, #03a9f4);
      color: #ffffff;
    }

    .empty {
      padding: 20px 0;
      text-align: center;
      opacity: 0.65;
      font-size: 14px;
    }
  `;
}
