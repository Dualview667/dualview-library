# Security

Dualview reads transactions and never holds keys or submits transactions.

## Reporting a vulnerability

Use GitHub's private vulnerability reporting on this repository (Security tab, "Report a
vulnerability"). Include the affected version, a minimal public or synthetic transaction and
the steps to reproduce. Please do not open a public issue for a vulnerability, and do not send
secret keys or private RPC credentials.

## Notes for integrators

- A hash lookup sends the hash to the RPC server you configure. Errors do not include the RPC
  URL, which may carry an API key.
- Decoded values come from the transaction and are untrusted text. Escape them before showing
  them in HTML.
- Signatures are reported, not verified.
