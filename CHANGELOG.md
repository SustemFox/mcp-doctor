# Changelog

All notable changes to this project follow
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- `--servers <file>` probes every server in a JSON file, so CI can check a whole fleet
- see the open issues — anything labelled 💰 Reward can be picked up

### Fixed
- the handshake timer is cleared once the server answers, so a healthy run no longer waits out `--timeout`
- `--json` exits 1 when a server is broken, like the human output

## [0.1.0] - 2026-10-20

### Added
- first release of `mcp-doctor`
- MIT licensed, CI on Node 20/22/24
