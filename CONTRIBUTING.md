# Contributing

Bug reports and improvements are welcome.

- **Bugs:** open an issue with your system, Node.js version, the command and the full message.
- **Changes:** fork, create a branch and open a pull request. `npm test` must pass.
- **New voices:** add them to `src/voices.js` with their sha256 and the licence from their `MODEL_CARD`.
- The only dependency is the official engine (`sherpa-onnx-node`, pinned to 1.13.8 because 2.x does not read Piper voices as they are). Let's keep it that way.
