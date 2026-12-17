# UI System

PHPolygon provides two UI approaches: an immediate-mode `UIContext` for simple in-game interfaces, and a retained-mode widget tree for complex layouts.

## Immediate Mode (UIContext)

```php
use PHPolygon\UI\UIContext;
use PHPolygon\UI\UIStyle;

$ui = new UIContext($renderer, $input, new UIStyle(...));

// In your render callback:
$ui->begin($x, $y, $width);

if ($ui->button('start_btn', 'Start Game', $buttonWidth)) {
    // Button was clicked
}

$volume = $ui->checkbox('mute_cb', 'Mute Sound', $isMuted);
$ui->label('Score: 42,000');
$ui->separator();

$ui->end();
```

### Immediate-Mode Widgets

| Widget | Method | Returns |
|---|---|---|
| Button | `button(id, label, width, disabled?)` | `bool` - true on release |
| Checkbox | `checkbox(id, label, value)` | `bool` - new value |
| Label | `label(text)` | `void` |
| Separator | `separator()` | `void` |

### Layout

`UIContext` uses vertical flow by default. Use `'horizontal'` for row layouts:

```php
$ui->begin($x, $y, $width);              // vertical
$ui->label('Choose:');
$curY = $ui->getCursorY();
$ui->end();

$ui->begin($x, $curY, $width, 'horizontal');
$ui->button('opt_a', 'Option A', $btnW);
$ui->button('opt_b', 'Option B', $btnW);
$ui->end();
```

## Retained Mode (Widget Tree)

For complex UIs, PHPolygon provides a retained-mode widget system with a `WidgetTree` and layout containers.

### Layout Widgets

| Widget | Purpose |
|---|---|
| `HBox` | Horizontal container |
| `VBox` | Vertical container |
| `Stack` | Stacked/layered container |
| `Panel` | Container with border and padding |
| `ScrollView` | Scrollable container |
| `Anchor` | Anchor-based positioning |
| `Spacer` | Empty spacing |
| `Separator` | Visual separator line |

### Input Widgets

| Widget | Purpose |
|---|---|
| `Button` | Clickable button with label and press state |
| `Checkbox` | Checkbox with toggle state |
| `Toggle` | Toggle switch |
| `Slider` | Numeric slider (0.0-1.0) |
| `TextInput` | Text input field |
| `Dropdown` | Dropdown menu selector |

### Display Widgets

| Widget | Purpose |
|---|---|
| `Label` | Text label |
| `Image` | Image display |
| `ProgressBar` | Progress indicator |

### Sizing

Widgets support flexible sizing via `Sizing`:

```php
use PHPolygon\UI\Widget\Sizing;

$button = new Button('Click me');
$button->sizing = new Sizing(fillWidth: true, height: 40);
```

Padding and margins use `EdgeInsets`:

```php
use PHPolygon\UI\Widget\EdgeInsets;

$panel = new Panel();
$panel->padding = new EdgeInsets(left: 10, top: 10, right: 10, bottom: 10);
```

## UISystem

The `UISystem` is an ECS system that manages UI layers and widget rendering. Register it like any other system:

```php
$world->addSystem(new UISystem($renderer, $input));
```

## Wrapping Buttons

`button()` draws one line at style height. For labels that must survive long translations use `wrapButton()`: the label wraps (CJK breaks between characters), the button grows per extra line and nothing is cut. `fitButtonLabels()` finds one shared font size and line count for a row of equal buttons, `layoutButtonRow()` sizes a row to its labels.

## Resolution-Independent Panels

A panel laid out for a 1080-line screen is tiny on 4K. Instead of a magnifying transform (which stretches the glyph atlas), draw it through a scaling pair that shares one `UIScale`:

```php
use PHPolygon\Rendering\ScaledRenderer2D;
use PHPolygon\Runtime\ScaledInput;
use PHPolygon\UI\UIScale;

$scale = new UIScale();
$renderer = new ScaledRenderer2D($engine->renderer2D, $scale);
$input = new ScaledInput($engine->input, $scale);

// per frame, while rendering:
$scale->set(UIScale::forScreen($engine->renderer2D->getHeight(), userFactor: $playerChoice));
[$previousRenderer, $previousInput] = $ui->useBackends($renderer, $input);
try {
    drawPanel($renderer, $ui);   // lay out in logical 1080-line pixels
} finally {
    $ui->useBackends($previousRenderer, $previousInput);
}
```

`ScaledRenderer2D` multiplies every position, size, line width and font size by the factor (text is requested at the larger size, so it stays crisp) and reports logical sizes; `ScaledInput` divides the pointer position. `UIScale::forScreen()` returns `max(1, height / 1080) × userFactor`, snapped to eighths (1440 → 1.375, 2160 → 2).

## Dropdown Overlays

Dropdown option lists are rendered as deferred overlays via `flushOverlays()`.
Call this once at the end of the frame, after all `begin()`/`end()` pairs:

```php
// After all UI rendering
$ui->flushOverlays();
```

This ensures dropdown lists render on top of all other widgets regardless of
draw order. Without it, widgets drawn after the dropdown occlude its option list.

## Text Fields

Text fields support:
- Blinking cursor (1Hz) at the insertion point
- Character insertion at cursor position (not just append)
- Arrow key navigation, backspace at cursor, delete forward

## Text Areas (code editing)

`textArea($id, $value, $rows, $underlay, $indentRules)` edits multi-line text through
`UI\TextEdit\TextEditModel` (pure model: buffer, caret, selection, undo; positions are code points):

- Tab / Shift+Tab (also over a line selection), Enter with auto-indent (`IndentRules`:
  `IndentRules::braces()` or `offside()` per language), smart Home, Ctrl+Home/End
- Shift selection, mouse drag, double-click selects a word, Ctrl word jumps
- Ctrl+A/C/X/V, Ctrl+Z / Ctrl+Y / Ctrl+Shift+Z (a typing run is one undo step)
- macOS: Command for shortcuts, Option for word jumps

Shortcut letters follow the keyboard layout (`VioKeyboardLayout` = php-vio `vio_key_name()`, so
Ctrl+Z hits the Z keycap on QWERTZ too). The clipboard is a `ClipboardInterface`: `VioClipboard`
(system clipboard, php-vio 2.33+) when the input is `VioInput`, otherwise `MemoryClipboard` -
tests never touch the user's clipboard. The returned `TextAreaView` reports `caret` and
`selectionStart` / `selectionEnd`.

## Modal Interaction Gate

`setInteractive(false)` gates the widgets behind a modal overlay: they still render, but hover -
and with it every click - misses. Restore `true` before the modal draws its own widgets.

```php
$ui->setInteractive(false);
drawPanelsBehindModal();   // visible but unresponsive
$ui->setInteractive(true);
drawConfirmDialog();        // own widgets respond again
```

## Rebindable Input Actions

The bindings given to `InputMap::addAction()` are the action's **defaults**; rebinding is built
in. The engine never persists it - the game stores the exported array in its own settings.

```php
$map->addAction('replay', InputBinding::key(71))      // G
    ->reserve(87, 65, 83, 68)                          // keys the game reads directly
    ->setRebindable('interact', false)                 // locked: its keys count as reserved
    ->setConflictPolicy(RebindConflictPolicy::Reject); // or Swap
$result = $map->rebind('replay', 84);                  // RebindResult: status + otherAction
$map->resetBinding('replay');
$settings['keys'] = $map->exportOverrides();          // only non-default actions
$dropped = $map->importOverrides($settings['keys']);  // re-validated on load
```

- `InputMap::poll()` / `InputMapSystem` read only `isKeyDown()` and never consume press edges.
- Reserved keys and keys of locked actions are refused (`RebindStatus::Reserved`); a clash with
  another action is `Conflict`, or with policy `Swap` the other action takes the old key.
- `KeyLabel` names keys for the UI (printable keys through the current layout, named keys via
  `input.key.<slug>` translations). `KeyCapture` is the "press a key" prompt; it polls
  `isKeyDown()` only, and Escape is excluded by default so the game can read it as cancel.

## Dropdown Lists Without a Wheel

An open `dropdown()` longer than `maxVisibleItems` can be reached without a mouse wheel (v0.155): Up and Down move a highlighted row, PageUp and PageDown a visible page, Home and End the ends, Enter or KP-Enter picks it, Escape closes without changing the selection (all through `isKeyTyped`, so a held key repeats). A thin track and thumb are drawn at the right edge; dragging the thumb or clicking the track (a page per click) scrolls and never picks an entry or closes the list. The wheel behaves as before and there is no API change.

Enter and Escape are not consumed. A game that also reads them (a pause menu on Escape, a confirm on Enter) asks `$ui->hasOpenDropdown()` in its update, which runs before the dropdown closes in `render()`, and leaves the key alone while it is true.

## Text Size

`$ui->setTextScale($settings->textScale)` (v0.107) scales every font size of the immediate-mode `UIContext`, clamped to 0.75 to 3.0 like `AccessibilitySettings::$textScale`. Heights and auto-sized widths follow the font; buttons and dropdowns with a fixed width keep it and shrink their text to fit, never below the unscaled size. `getTextScale()` and `textScale()` (a `PHPolygon\UI\TextScale`) give the game the effective factor for its own text. For the retained mode use `WidgetTree::setTextScale()`. The factor composes with `UIScale`. A game on a fixed design grid cannot reflow; `TextScale::fromSettings()`, `font()`, `box()`, `measure()` and `capped()` help it, but giving the text room is that game's layout work.

## Per-Em Glyph Size

`EngineConfig::$fontEmSize` (v0.136, opt-in) rasterises glyphs per em where the installed php-vio supports it, so a font size means the same on every font. The default keeps the earlier sizing.

## Menu Kit

`PHPolygon\UI\Menu` (v0.132, extended in v0.133) is a small list-menu layer for title and pause screens. It is separate from `WidgetTree` on purpose: a game menu wants Up and Down that wrap and skip disabled rows, Left and Right on choices, Escape as back and a game pad. The pieces are headless and drawn on any `Renderer2DInterface`.

```php
use PHPolygon\UI\Menu\{ConfirmDialog, Menu, MenuInput, MenuItem, MenuPlacement, MenuRenderer, MenuRole, MenuStack, MenuStyle, VioMenuPad};

$stack = new MenuStack();
$main = new Menu('main', [
    MenuItem::action('play', 'menu.play', fn () => $startGame()),
    MenuItem::localeChoice('lang', 'menu.language', $locales, ['en' => 'English', 'de' => 'Deutsch']),
    MenuItem::action('quit', 'menu.quit', fn () => ConfirmDialog::push($stack, 'menu.quit_title', '', 'menu.quit',
        'menu.stay', $exit, translate: fn (string $k) => $locales->t($k), confirmRole: MenuRole::Danger)),
], title: 'menu.title', translate: fn (string $k) => $locales->t($k));
$stack->push($main);

$style = new MenuStyle(textColor: $brandText, focusColor: $brandAccent, fontId: 'ui', placement: MenuPlacement::Left);
$menuInput = new MenuInput($engine->input, VioMenuPad::reader());     // create once and keep

// per frame
$layout = MenuRenderer::draw($renderer, $stack->top(), $style);
$menuInput->process($stack, $layout);
```

- `MenuItem::action`, `toggle`, `choice` and `localeChoice`; with a `$translate` closure every label, title and body is a locale key or literal text.
- `MenuStack` handles `push`, `pop`, `replace`, `top` and `back`; only the top screen gets input. `ConfirmDialog::push()` closes itself before it runs the callback.
- `MenuInput` reads arrows or WASD, Enter or Space, Escape and the pointer. Whatever is held when a screen opens is ignored until released, so a key that opened the menu does not also activate a row.
- A second action per row (`withSecondary()`, for example delete a save slot), row roles (`MenuRole::Confirm`, `Danger`), `MenuStyle` palette, fonts and sizes; rows are at least 44 logical pixels high and the focused row does not rely on colour alone.
- The game builds its menus and callbacks, passes its own `MenuStyle`, calls `draw()` and `process()` once per frame while the menu is up and skips its own gameplay systems meanwhile.

## Retained Widget Additions

- **Button variants** (v0.130): `Button::$variant` is `ghost` (default), `primary`, `secondary`, `danger` or `link`. `UIStyle` gained role colours `dangerColor`, `successColor`, `warningColor`, `infoColor` and `onAccentColor`.
- **Overflow menu** (v0.134): `MenuButton` is a "..." button that opens a popup list of actions for a card or row (`items`, `menuKey`, events `item:<id>` and `click`).
- **`Stepper`** (minus button, value, plus button, arithmetic in `Math\SteppedValue`) and **`Callout`** (a hint box next to an anchor rectangle that picks its side by the free room, `UI\CalloutPlacement`) (v0.124).
- **Key bindings with modifiers** (v0.106): `InputBinding::key(258, InputBinding::MOD_SHIFT)` fires only while those modifiers are held; `KeyCapture::start(withModifiers: true)` captures them and `KeyLabel` prints `Shift+Tab`.

## Keyboard Focus and Screen Readers

Two independent, opt-in layers on the retained `WidgetTree` (v0.106 and v0.107). Both are off by default: a tree that is never told otherwise reads no extra keys and sends nothing anywhere.

**Keyboard focus:** `$tree->setKeyboardNavigation(true)`. Tab and Shift+Tab walk the visible, enabled, focusable widgets in document order, Enter or Space activate, arrows work inside sliders, tab bars and open dropdowns, and a focus ring is drawn when focus came from the keyboard. A keyboard-focused button does not swallow the game's keys. A host that builds a new tree every frame keeps one `FocusState` and passes it as the last constructor argument. `setFocusScope($subtree)` keeps traversal inside a dialog.

**Screen reader:** an `AccessibilityBridge` over an `AccessibilitySink` (`VioAccessibilitySink` uses php-vio's accessibility functions):

```php
use PHPolygon\UI\Accessibility\AccessibilityBridge;
use PHPolygon\UI\Accessibility\VioAccessibilitySink;

$bridge = new AccessibilityBridge(VioAccessibilitySink::forWindow($window), 'Window title', $boundsTransform);
$bridge->sync($tree);                           // once per frame after layout
$bridge->announce('Research finished');         // a status message; leaves focus alone
$bridge->syncLayers([new AccessibilityLayer($tree, 'panel'), new AccessibilityLayer($dialog, 'dialog', modal: true, label: 'Settings')]);
```

Without the php-vio accessibility functions, or on a platform that reports no accessibility support, the bridge is a silent no-op. Widgets with no text of their own (icon buttons) need an `accessibleLabel`; `accessibleDescription`, `accessibleRole`, `accessibleId`, `focusable` and `focusOrder` are on every widget type. `RecordingAccessibilitySink` and `ScriptedInput` in `PHPolygon\Testing` are test doubles for both layers. The bridge has been verified against php-vio's contract in headless tests only, not on a real screen reader (Narrator, NVDA, VoiceOver, Orca).

## Progress Signs

`ProgressBoard` is a world sign with up to three lines and a progress bar; see [World Motion](/guide/world-motion#progress-boards).
## Important Notes

- UIContext text rendering automatically benefits from fallback fonts configured on the renderer (see [Fallback Font Chain](/guide/rendering#fallback-font-chain))
- Immediate-mode `UIContext` must be called from `render()`, not `update()`
- Constructor accepts `InputInterface`, not the concrete `Input` class
- `button()` uses `isMouseButtonReleased` internally - safe on macOS
- `disabled=true` makes a button non-clickable with distinct styling
- Mouse button events are non-consuming: all callers within the same frame see the same state (required for immediate-mode UI)
