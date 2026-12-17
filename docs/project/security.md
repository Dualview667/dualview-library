# Security

Dualview reads transactions. It holds no keys and submits nothing.

Report a vulnerability through GitHub's private vulnerability reporting on the repository
(Security tab). Include the version, a minimal public or synthetic transaction and the steps to
reproduce. Do not include secret keys or private RPC credentials.

A hash lookup sends the hash to the RPC server you configure, and error messages leave out the
URL. Decoded values come from the transaction and are untrusted text. Escape them in HTML.

The policy is also in
[SECURITY.md](https://github.com/Dualview667/dualview-library/blob/main/SECURITY.md).
