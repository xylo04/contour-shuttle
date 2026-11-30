# Shuttle - WebHID

This folder contains an example implementation for the WebHID version of the Shuttle library.

[Try the hosted demo](https://nytamin.github.io/contour-shuttle/).

When a ShuttleXpress connects, a simple SVG schematic shows its circular body, five buttons around the upper half of the shuttle wheel, jog wheel, and live input state. The event handlers in `src/app.ts` are the integration example; the drawing is only a visual aid. Other supported models still connect and log events, but do not use the Xpress-specific schematic.

The jog marker advances 36° per detent, based on testing a physical ShuttleXpress. Shuttle rotation is illustrative, not a measured physical angle.

WebHID requires a supported Chromium-based desktop browser and a secure context (HTTPS or localhost). On Linux, ensure your system grants the logged-in user access to the controller's HID device. See the [project README](../../README.md) for the library's Linux setup notes.
