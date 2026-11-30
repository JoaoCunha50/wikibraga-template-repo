FROM mediawiki:1.43.11

RUN apt-get update && apt-get install -y \
    git \
    unzip \
    libicu-dev \
    imagemagick \
    ghostscript \
    && docker-php-ext-install intl \
    && rm -rf /var/lib/apt/lists/*

RUN git clone https://gerrit.wikimedia.org/r/mediawiki/extensions/Cargo.git /var/www/html/extensions/Cargo \
    && git -C /var/www/html/extensions/Cargo checkout eec076da90b93ff85a008a36006df1960b8740d0

RUN git clone --branch REL1_43 --single-branch https://github.com/wikimedia/mediawiki-extensions-PageForms.git /var/www/html/extensions/PageForms \
    && git -C /var/www/html/extensions/PageForms checkout 9462be3f1426ac0941493dc44d0df2276cc2f383

RUN git clone https://github.com/edwardspec/mediawiki-moderation.git /var/www/html/extensions/Moderation \
    && git -C /var/www/html/extensions/Moderation checkout f0d423d11eb954ed7429d7618c1868303a5a5832

# Avisos e erros do PHP vão para o log do container, não para a página
RUN printf 'display_errors = Off\nlog_errors = On\n' > "$PHP_INI_DIR/conf.d/wikibraga.ini"
