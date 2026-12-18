# Local HTTP fixture

Run `node tests/fixtures/phase0-http/server.ts` from the project root. The fixture listens on 127.0.0.1:5192 and accepts local H5 origins on ports 5182 and 5184. Stop the demo Mock first because it uses the same port.

- GET `/success`, `/http-error`, `/business-error`, `/slow`, `/download`, `/download-error`
- POST `/upload`, `/upload-error`, `/upload-slow`

Downloads send 1 MiB of synthetic data. Uploads are limited to 20 MiB and discarded. Use test data only.
