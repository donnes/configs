-- Keep only your personal keybinding overrides here. Add new bindings or
-- unbind defaults before replacing them.

-- See current bindings and descriptions:
--   omarchy menu keybindings --print

-- To disable every Omarchy default binding, set this in
-- ~/.config/hypr/hyprland.lua before require("default.hypr.omarchy"), then add
-- only the bindings you want below:
--   omarchy_default_bindings = false

-- To disable all preinstalled app/webapp bindings, set:
--   omarchy_preinstalled_bindings = false

-- Add a new binding.
-- o.bind("SUPER + SHIFT + R", "SSH", "alacritty -e ssh your-server")

-- Change an existing binding by unbinding it first, then binding the key again.
-- This example changes SUPER+SPACE from the launcher to the Omarchy root menu.
-- hl.unbind("SUPER + SPACE")
-- o.bind("SUPER + SPACE", "Omarchy menu", "omarchy-menu toggle root")

-- Disable a default binding without replacing it.
-- hl.unbind("SUPER + SHIFT + B")

-- Logitech MX Keys examples:
-- o.bind("SUPER + SHIFT + S", nil, "omarchy-capture-screenshot")
-- o.bind("SUPER + H", nil, "voxtype record toggle")
-- o.bind("SUPER + PERIOD", nil, "omarchy-shell shell toggle omarchy.emojis")

-- Screen capture off the Print key, which this keyboard does not have.
-- SUPER+SHIFT+S and SUPER+SHIFT+P previously opened the Google Maps and
-- Google Photos webapps, and SUPER+SHIFT+T opened btop; all are still
-- available from the apps menu.
o.rebind("SUPER + SHIFT + S", "Screenshot", "omarchy-capture-screenshot")
o.rebind(
  "SUPER + SHIFT + R",
  "Screenrecording",
  "omarchy-capture-screenrecording --stop-recording || omarchy-menu toggle trigger.capture.screenrecord"
)
o.rebind("SUPER + SHIFT + P", "Color picker", "pkill hyprpicker || hyprpicker -a")
o.rebind("SUPER + SHIFT + T", "Extract text (OCR) from screenshot", "omarchy-capture-text")

-- Drop the HEY calendar and email webapp bindings.
hl.unbind("SUPER + SHIFT + C")
hl.unbind("SUPER + SHIFT + E")
hl.unbind("SUPER + SHIFT + ALT + E")

-- Hex dictation on F10. Hyprland ignores the key recorded in Hex's Settings
-- and only delivers shortcuts bound here. A key without modifiers keeps held
-- modifiers out of Hex's paste. The script toggles dictation and resumes
-- music once the Bluetooth headset is back in music mode.
o.bind("F10", "Toggle Hex dictation", "hex-dictation-toggle")

-- Tinycast launcher and hotkeys, managed in Tinycast Settings.
require("hypr.tinycast")

-- Monodrive as the file manager, in place of Folio.
o.rebind("SUPER + SHIFT + F", "File manager", "uwsm-app -- monodrive")
o.rebind("SUPER + ALT + SHIFT + F", "File manager (cwd)", 'uwsm-app -- monodrive "$(omarchy-cmd-terminal-cwd)"')
