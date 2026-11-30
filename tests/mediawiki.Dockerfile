FROM mediawiki:1.43.11

RUN set -eux; \
    mkdir -p /tmp/cargo-source; \
    curl --fail --silent --show-error --location \
      https://codeload.github.com/wikimedia/mediawiki-extensions-Cargo/tar.gz/eec076da90b93ff85a008a36006df1960b8740d0 \
      | tar -xz --strip-components=1 -C /tmp/cargo-source; \
    mv /tmp/cargo-source /var/www/html/extensions/Cargo; \
    test -f /var/www/html/extensions/ParserFunctions/extension.json
