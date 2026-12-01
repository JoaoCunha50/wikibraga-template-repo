/* =====================================================================
   Wiki SC Braga — MediaWiki:Common.js
   Interface do site, por cima do skin Vector 2022.

   Índice
     1   Configuração (menu, footer, logótipo) — o único sítio a editar
     2   Funções auxiliares
     3   Header
     4   Footer
     5   Menus laterais do Vector (passam para a barra da página)
     6   Tipos de página (jogador, jogo, época…) para caras e ícones
     7   Pesquisa da Página Principal
     8   Páginas vistas recentemente
     9   Sugestões da Página Principal
     10  Sessão iniciada
     11  Modo claro
     12  Ícone do separador (favicon)
     13  Página Principal: funções comuns
     14  Página Principal: "Neste dia"
     15  Página Principal: "Quem fez a história"
     16  Página Principal: carrossel do artigo em destaque
     17  Página Principal: "Artigos que precisam de ajuda"
     18  Página de pesquisa completa
     19  Página do jogador
     20  Página do jogo
     21  Histórico de edições
     22  Página da modalidade
     23  Página Figuras
     24  Página do treinador
     25  Página da época
     26  Mostrar a página de uma só vez
     27  Arranque
   ===================================================================== */
( function () {
	'use strict';

	/* ------------------------------------------------------------------
	   1. Configuração — menu, footer e logótipo
	   É o único sítio a editar para mudar ligações e textos.
	   Cada ligação é o NOME DA PÁGINA no wiki (ou um URL completo).
	   ------------------------------------------------------------------ */
	var RB = {
		logo: 'Simbolo SC Braga.png', // ficheiro carregado em Especial:Carregar ficheiro
		pastaImagens: '/images', // pasta onde o MediaWiki guarda os ficheiros carregados ($wgUploadPath)

		menu: [
			{ texto: 'O Clube', pagina: 'Sporting Clube de Braga' },
			{ texto: 'Figuras', pagina: 'Categoria:Jogadores do SC Braga' },
			{ texto: 'Modalidades', pagina: 'Categoria:Modalidades do SC Braga' },
			{ texto: 'Momentos', pagina: 'Categoria:Grandes Momentos' }
		],

		contribuir: 'Project:Como contribuir',

		// atalhos no topo da página de cada modalidade
		modalidades: [ 'Futebol', 'Futebol Feminino', 'Futsal', 'Basquetebol', 'Voleibol', 'Atletismo' ],

		// "Artigos que precisam de ajuda" (Página Principal): uma página ao acaso de cada categoria
		ajuda: [
			{ categoria: 'Jogadores sem foto', problema: 'Falta foto', descricao: 'Falta a fotografia do jogador' },
			{ categoria: 'Épocas com dados em falta', problema: 'Dados em falta', descricao: 'Época com dados por completar' },
			{ categoria: 'Jogos sem resultado', problema: 'Sem resultado', descricao: 'Ficha de jogo sem resultado' },
			{ categoria: 'Jogos com dados inválidos', problema: 'Verificar', descricao: 'Dados por verificar' },
			{ categoria: 'Jogadores com dados inválidos', problema: 'Verificar', descricao: 'Dados por verificar' }
		],

		rodape: {
			descricao: 'A Wiki SC Braga é um projeto colaborativo que documenta a história do Sporting Clube de Braga — jogadores, épocas, títulos e momentos — da forma mais completa e rigorosa possível.',
			colunas: [
				{
					titulo: 'Wiki',
					links: [
						{ texto: 'Site Oficial', url: 'https://www.scbraga.pt' },
						{ texto: 'Como contribuir', pagina: 'Project:Como contribuir' },
						{ texto: 'Normas de edição', pagina: 'Project:Normas de edição' },
						{ texto: 'Contactos', pagina: 'Project:Contactos' }
					]
				},
				{
					titulo: 'Explorar',
					links: [
						{ texto: 'Clube', pagina: 'Sporting Clube de Braga' },
						{ texto: 'Figuras', pagina: 'Categoria:Jogadores do SC Braga' },
						{ texto: 'Modalidades', pagina: 'Categoria:Modalidades do SC Braga' },
						{ texto: 'Momentos', pagina: 'Categoria:Grandes Momentos' }
					]
				},
				{
					titulo: 'Siga-nos',
					links: [
						{ texto: 'Instagram', url: 'https://www.instagram.com/scbragaoficial/' },
						{ texto: 'X / Twitter', url: 'https://x.com/SCBragaOficial' },
						{ texto: 'Facebook', url: 'https://www.facebook.com/SCBragaOficial' }
					]
				}
			],
			copyright: '© ' + new Date().getFullYear() + ' Wiki SC Braga · Feito por adeptos, para adeptos',
			legal: [
				{ texto: 'Termos de utilização', pagina: 'Project:Termos de utilização' },
				{ texto: 'Privacidade', pagina: 'Project:Política de privacidade' },
				{ texto: 'Direitos de autor', pagina: 'Project:Direitos de autor' }
			]
		}
	};

	/* ------------------------------------------------------------------
	   2. Funções auxiliares
	   ------------------------------------------------------------------ */
	function href( item ) {
		return item.url || mw.util.getUrl( item.pagina );
	}

	function el( tag, attrs, filhos ) {
		var e = document.createElement( tag );
		Object.keys( attrs || {} ).forEach( function ( k ) {
			if ( k === 'text' ) {
				e.textContent = attrs[ k ];
			} else if ( k === 'html' ) {
				e.innerHTML = attrs[ k ];
			} else {
				e.setAttribute( k, attrs[ k ] );
			}
		} );
		( filhos || [] ).forEach( function ( f ) {
			e.appendChild( f );
		} );
		return e;
	}

	function link( item, classe ) {
		var a = el( 'a', { href: href( item ), text: item.texto } );
		if ( classe ) {
			a.className = classe;
		}
		if ( item.url ) {
			a.target = '_blank';
			a.rel = 'noopener';
		}
		return a;
	}

	// MD5 de um texto (UTF-8), em hexadecimal: o MediaWiki usa-o para escolher a pasta de cada ficheiro
	function md5( texto ) {
		var bytes = unescape( encodeURIComponent( texto ) );
		var n = bytes.length;
		var palavras = [];
		var i;
		for ( i = 0; i < n; i++ ) {
			palavras[ i >> 2 ] |= bytes.charCodeAt( i ) << ( ( i % 4 ) * 8 );
		}
		palavras[ n >> 2 ] |= 0x80 << ( ( n % 4 ) * 8 );
		palavras[ ( ( ( n + 8 ) >> 6 ) + 1 ) * 16 - 2 ] = n * 8;
		var total = ( ( ( n + 8 ) >> 6 ) + 1 ) * 16;
		var S = [ 7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21 ];
		var K = [];
		for ( i = 0; i < 64; i++ ) {
			K[ i ] = Math.floor( Math.abs( Math.sin( i + 1 ) ) * 4294967296 ) | 0;
		}
		var h = [ 0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476 ];
		for ( var bloco = 0; bloco < total; bloco += 16 ) {
			var a = h[ 0 ], b = h[ 1 ], c = h[ 2 ], d = h[ 3 ];
			for ( i = 0; i < 64; i++ ) {
				var f, g, ronda = i >> 4;
				if ( ronda === 0 ) {
					f = ( b & c ) | ( ~b & d );
					g = i;
				} else if ( ronda === 1 ) {
					f = ( d & b ) | ( ~d & c );
					g = ( 5 * i + 1 ) % 16;
				} else if ( ronda === 2 ) {
					f = b ^ c ^ d;
					g = ( 3 * i + 5 ) % 16;
				} else {
					f = c ^ ( b | ~d );
					g = ( 7 * i ) % 16;
				}
				var tmp = d;
				d = c;
				c = b;
				var x = ( a + f + K[ i ] + ( palavras[ bloco + g ] | 0 ) ) | 0;
				var s = S[ ronda * 4 + ( i % 4 ) ];
				b = ( b + ( ( x << s ) | ( x >>> ( 32 - s ) ) ) ) | 0;
				a = tmp;
			}
			h[ 0 ] = ( h[ 0 ] + a ) | 0;
			h[ 1 ] = ( h[ 1 ] + b ) | 0;
			h[ 2 ] = ( h[ 2 ] + c ) | 0;
			h[ 3 ] = ( h[ 3 ] + d ) | 0;
		}
		var hex = '';
		h.forEach( function ( v ) {
			for ( var k = 0; k < 4; k++ ) {
				hex += ( '0' + ( ( v >>> ( k * 8 ) ) & 0xff ).toString( 16 ) ).slice( -2 );
			}
		} );
		return hex;
	}

	// endereço direto de um ficheiro carregado no wiki (ex.: /images/f/f3/Jogador_362.png),
	// sem passar por Especial:FilePath, que obriga a um pedido extra ao servidor por imagem
	function enderecoFicheiro( nome ) {
		var ficheiro = nome.trim().replace( / /g, '_' );
		ficheiro = ficheiro.charAt( 0 ).toUpperCase() + ficheiro.slice( 1 );
		var pasta = md5( ficheiro );
		return RB.pastaImagens + '/' + pasta.charAt( 0 ) + '/' + pasta.slice( 0, 2 ) + '/' + encodeURIComponent( ficheiro );
	}

	// silhueta de uma pessoa, para quem ainda não tem fotografia
	var SILHUETA = 'data:image/svg+xml,' + encodeURIComponent( '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">' +
		'<rect width="100" height="100" fill="#e5dfda"/><circle cx="50" cy="38" r="17" fill="#b9aea7"/>' +
		'<path d="M16 100c0-21 15-35 34-35s34 14 34 35z" fill="#b9aea7"/></svg>' );

	// ---- Bandeiras ----
	// código ISO de cada país (como aparece nas fichas), para a bandeira do flagcdn.com
	var CODIGOS_PAISES = {
		'África do Sul': 'za', 'Alemanha': 'de', 'Angola': 'ao', 'Argélia': 'dz', 'Argentina': 'ar', 'Austrália': 'au',
		'Áustria': 'at', 'Bélgica': 'be', 'Benim': 'bj', 'Bósnia e Herzegovina': 'ba', 'Brasil': 'br', 'Bulgária': 'bg',
		'Burkina Faso': 'bf', 'Cabo Verde': 'cv', 'Camarões': 'cm', 'Catar': 'qa', 'Chéquia': 'cz', 'Chile': 'cl',
		'Colômbia': 'co', 'Coreia do Sul': 'kr', 'Costa do Marfim': 'ci', 'Croácia': 'hr', 'Dinamarca': 'dk', 'Egito': 'eg',
		'Eslováquia': 'sk', 'Eslovénia': 'si', 'Espanha': 'es', 'Estados Unidos': 'us', 'França': 'fr', 'Gabão': 'ga',
		'Gana': 'gh', 'Grécia': 'gr', 'Guiné': 'gn', 'Guiné-Bissau': 'gw', 'Hungria': 'hu', 'Inglaterra': 'gb-eng',
		'Irlanda': 'ie', 'Israel': 'il', 'Itália': 'it', 'Japão': 'jp', 'Líbia': 'ly', 'Mali': 'ml', 'Marrocos': 'ma',
		'México': 'mx', 'Moçambique': 'mz', 'Montenegro': 'me', 'Nigéria': 'ng', 'Noruega': 'no', 'Países Baixos': 'nl',
		'Paraguai': 'py', 'Peru': 'pe', 'Polónia': 'pl', 'Portugal': 'pt', 'Reino Unido': 'gb', 'Roménia': 'ro',
		'Rússia': 'ru', 'São Tomé e Príncipe': 'st', 'Senegal': 'sn', 'Sérvia': 'rs', 'Suécia': 'se', 'Suíça': 'ch',
		'Tunísia': 'tn', 'Turquia': 'tr', 'Ucrânia': 'ua', 'Uruguai': 'uy', 'Venezuela': 've', 'Zâmbia': 'zm'
	};

	function bandeira( pais ) {
		var codigo = CODIGOS_PAISES[ ( pais || '' ).trim() ];
		return codigo ? el( 'img', { class: 'rb-bandeira', src: 'https://flagcdn.com/' + codigo + '.svg', alt: '', loading: 'lazy' } ) : null;
	}

	// põe a bandeira antes do país nas etiquetas do topo e na linha "Nacionalidade" da ficha
	function colocarBandeiras( raiz ) {
		Array.prototype.forEach.call( raiz.querySelectorAll( '.rb-jog-hero__etiquetas .rb-jog-etiqueta, .rb-jog-ficha__linha' ), function ( no ) {
			var alvo = no.classList.contains( 'rb-jog-ficha__linha' ) ?
				( /^Nacionalidade$/.test( ( no.firstElementChild || {} ).textContent || '' ) ? no.lastElementChild : null ) : no;
			if ( !alvo || alvo.querySelector( '.rb-bandeira' ) ) {
				return;
			}
			var b = bandeira( alvo.textContent );
			if ( b ) {
				alvo.classList.add( 'rb-com-bandeira' );
				alvo.insertBefore( b, alvo.firstChild );
			}
		} );
	}

	// fotografia de uma pessoa; sem ficheiro (ou se não carregar) fica a silhueta
	function fotoPessoa( ficheiro, classe ) {
		var img = el( 'img', { class: classe || '', src: ficheiro ? enderecoFicheiro( ficheiro ) : SILHUETA, alt: '' } );
		if ( !ficheiro ) {
			img.classList.add( 'rb-silhueta' );
		}
		img.onerror = function () {
			img.onerror = null;
			img.src = SILHUETA;
			img.classList.add( 'rb-silhueta' );
		};
		return img;
	}

	var ICON_PLUS = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" fill="none"/></svg>';

	/* Marca: símbolo + "Wiki / SC BRAGA" */
	function marca() {
		var img = el( 'img', {
			src: enderecoFicheiro( RB.logo ),
			alt: '',
			width: '41',
			height: '49',
			class: 'rb-marca__simbolo'
		} );
		img.onerror = function () {
			img.style.display = 'none'; // se o ficheiro ainda não existir
		};
		// index.php sem título abre sempre a Página Principal
		return el( 'a', { class: 'rb-marca', href: mw.config.get( 'wgScript' ) }, [
			img,
			el( 'span', { class: 'rb-marca__texto' }, [
				el( 'span', { class: 'rb-marca__wiki', text: 'Wiki' } ),
				el( 'span', { class: 'rb-marca__clube', text: 'SC Braga' } )
			] )
		] );
	}

	/* ------------------------------------------------------------------
	   3. Header
	   ------------------------------------------------------------------ */
	function criarHeader() {
		var nav = el( 'nav', { class: 'rb-header__menu', 'aria-label': 'Navegação principal' } );
		RB.menu.forEach( function ( item ) {
			nav.appendChild( link( item ) );
		} );

		var contribuir = el( 'a', {
			class: 'rb-btn rb-btn--sm',
			href: mw.util.getUrl( RB.contribuir ),
			html: ICON_PLUS + '<span>Contribuir</span>'
		} );

		var acoes = el( 'div', { class: 'rb-header__acoes' }, [ contribuir ] );

		/* Reaproveita o menu de conta do Vector (perfil, preferências, entrar/sair),
		   para manter o login a funcionar sem o reescrever.
		   O CSS só deixa visível o botão da conta. */
		var userLinks = document.querySelector( '.vector-header-container .vector-user-links' );
		if ( userLinks ) {
			acoes.appendChild( userLinks );
		}

		// em ecrãs pequenos o menu fica escondido atrás deste botão (☰)
		var botaoMenu = el( 'button', { type: 'button', class: 'rb-header__abrir', 'aria-label': 'Abrir o menu', 'aria-expanded': 'false', html: '<span></span><span></span><span></span>' } );
		acoes.appendChild( botaoMenu );

		var header = el( 'header', { class: 'rb-header', role: 'banner' }, [
			el( 'div', { class: 'rb-header__inner' }, [
				marca(),
				el( 'span', { class: 'rb-header__sep', 'aria-hidden': 'true' } ),
				nav,
				acoes
			] )
		] );
		botaoMenu.addEventListener( 'click', function () {
			var aberto = header.classList.toggle( 'rb-header--aberto' );
			botaoMenu.setAttribute( 'aria-expanded', aberto ? 'true' : 'false' );
			botaoMenu.setAttribute( 'aria-label', aberto ? 'Fechar o menu' : 'Abrir o menu' );
		} );

		document.body.insertBefore( header, document.body.firstChild );
	}

	/* ------------------------------------------------------------------
	   4. Footer
	   ------------------------------------------------------------------ */
	// a ligação aponta para a página que está aberta?
	function ePaginaAtual( item ) {
		var titulo = item.pagina && mw.Title.newFromText( item.pagina );
		return !!titulo && titulo.getPrefixedDb() === mw.config.get( 'wgPageName' );
	}

	function criarFooter() {
		var r = RB.rodape;

		// a página aberta fica marcada a vermelho
		function ligacao( item ) {
			var a = link( item );
			if ( ePaginaAtual( item ) ) {
				a.setAttribute( 'aria-current', 'page' );
			}
			return a;
		}

		var colunas = r.colunas.map( function ( col ) {
			var c = el( 'div', { class: 'rb-footer__col' }, [
				el( 'p', { class: 'rb-footer__titulo', text: col.titulo } )
			] );
			col.links.forEach( function ( item ) {
				c.appendChild( ligacao( item ) );
			} );
			return c;
		} );

		var legal = el( 'div', { class: 'rb-footer__legal' } );
		r.legal.forEach( function ( item, i ) {
			if ( i > 0 ) {
				legal.appendChild( el( 'span', { 'aria-hidden': 'true', text: '·' } ) );
			}
			legal.appendChild( ligacao( item ) );
		} );

		var footer = el( 'footer', { class: 'rb-footer' }, [
			el( 'div', { class: 'rb-footer__inner' }, [
				el( 'div', { class: 'rb-footer__topo' }, [
					el( 'div', { class: 'rb-footer__marca' }, [
						marca(),
						el( 'p', { class: 'rb-footer__descricao', text: r.descricao } )
					] )
				].concat( colunas ) ),
				el( 'hr', { class: 'rb-footer__divisoria' } ),
				el( 'div', { class: 'rb-footer__rodape' }, [
					el( 'p', { text: r.copyright } ),
					legal
				] )
			] )
		] );

		document.body.appendChild( footer );
	}

	/* ------------------------------------------------------------------
	   5. Menus laterais do Vector
	   As colunas laterais estão escondidas no CSS. Para que "Ferramentas"
	   (Eliminar, Mover, Proteger…), "Conteúdos" e "Aparência" continuem
	   acessíveis, passam de colunas fixas a menus na barra da página.
	   ------------------------------------------------------------------ */
	function desafixarMenus() {
		[ 'vector-main-menu', 'vector-page-tools', 'vector-appearance', 'vector-toc' ].forEach( function ( id ) {
			var botao = document.querySelector( '#' + id + '-pinned-container .vector-pinnable-header-unpin-button' );
			if ( botao ) {
				botao.click();
			}
		} );
	}

	/* ------------------------------------------------------------------
	   6. Tipos de página (jogador, jogo, época…)
	   Usado pela pesquisa e pelas sugestões do hero para mostrar a cara
	   do jogador/treinador ou um ícone do tipo de página.
	   Vai buscar os dados às tabelas Cargo, só para os títulos pedidos.
	   ------------------------------------------------------------------ */
	var TIPOS = {
		jogador: 'Jogador',
		treinador: 'Treinador',
		jogo: 'Jogo',
		epoca: 'Época',
		modalidade: 'Modalidade',
		momento: 'Grande momento',
		pagina: 'Página'
	};

	function entreAspas( t ) {
		return '"' + t.replace( /\\/g, '\\\\' ).replace( /"/g, '\\"' ) + '"';
	}

	function consultarCargo( api, tabela, campos, titulos ) {
		return api.get( {
			action: 'cargoquery',
			tables: tabela,
			fields: '_pageName=p' + ( campos ? ',' + campos : '' ),
			where: '_pageName IN (' + titulos.map( entreAspas ).join( ',' ) + ')',
			limit: 50
		} ).then( function ( r ) {
			return ( r.cargoquery || [] ).map( function ( x ) {
				return x.title;
			} );
		}, function () {
			return [];
		} );
	}

	// devolve { "Título": { tipo, foto, detalhe } }
	function identificar( api, titulos ) {
		var info = {};
		titulos.forEach( function ( t ) {
			info[ t ] = { tipo: /^Época /.test( t ) ? 'epoca' : 'pagina' };
		} );
		if ( !titulos.length ) {
			return $.Deferred().resolve( info ).promise();
		}
		return $.when(
			consultarCargo( api, 'Jogadores', 'foto=f,posicao=pos', titulos ),
			consultarCargo( api, 'Treinadores', 'foto=f', titulos ),
			consultarCargo( api, 'Jogos', 'competicao=c,golos_braga=gb,golos_adversario=ga', titulos ),
			consultarCargo( api, 'Modalidades', 'foto=f', titulos ),
			consultarCargo( api, 'GrandesMomentos', '', titulos )
		).then( function ( jogadores, treinadores, jogos, modalidades, momentos ) {
			jogadores.forEach( function ( x ) {
				info[ x.p ] = { tipo: 'jogador', foto: x.f, detalhe: x.pos };
			} );
			treinadores.forEach( function ( x ) {
				// quem foi jogador e treinador fica como jogador (tem mais dados)
				if ( info[ x.p ] && info[ x.p ].tipo !== 'jogador' ) {
					info[ x.p ] = { tipo: 'treinador', foto: x.f };
				}
			} );
			jogos.forEach( function ( x ) {
				var resultado = ( x.gb !== '' && x.ga !== '' ) ? x.gb + '–' + x.ga : '';
				info[ x.p ] = { tipo: 'jogo', detalhe: [ x.c, resultado ].filter( Boolean ).join( ' · ' ) };
			} );
			modalidades.forEach( function ( x ) {
				info[ x.p ] = { tipo: 'modalidade' };
			} );
			momentos.forEach( function ( x ) {
				info[ x.p ] = { tipo: 'momento' };
			} );
			return info;
		} );
	}

	// a cara (se houver foto) ou o ícone do tipo de página
	function icone( dados, tamanho ) {
		if ( dados && dados.foto ) {
			var img = el( 'img', {
				class: 'rb-avatar',
				src: enderecoFicheiro( dados.foto ),
				alt: '',
				loading: 'lazy'
			} );
			img.onerror = function () {
				img.onerror = null;
				img.src = SILHUETA;
			};
			return img;
		}
		if ( dados && ( dados.tipo === 'jogador' || dados.tipo === 'treinador' ) ) {
			return el( 'img', { class: 'rb-avatar', src: SILHUETA, alt: '' } );
		}
		return el( 'span', { class: 'rb-tipo-ico rb-tipo-ico--' + ( dados ? dados.tipo : 'pagina' ), 'aria-hidden': 'true' } );
	}

	/* ------------------------------------------------------------------
	   7. Pesquisa da Página Principal
	   A predefinição {{PP Hero}} deixa um <div class="rb-pp-pesquisa">.
	   Aqui trocamos esse div por um formulário de pesquisa com uma lista
	   de resultados própria, que:
	     - procura no título E no texto (jogadores, jogos, épocas, competições…)
	     - mostra a cara do jogador/treinador ou um ícone do tipo de página
	     - abre "colada" à barra, com no máximo 4 linhas visíveis e scroll
	   ------------------------------------------------------------------ */
	var ICON_LUPA = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="11" cy="11" r="7" stroke="currentColor" stroke-width="2" fill="none"/><path d="m20 20-3.5-3.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
	var MAX_RESULTADOS = 10;

	// páginas das tabelas Cargo cujo nome CONTÉM o que se escreveu, em qualquer posição
	// ("ui" → Rui Duarte, Luís Horta…), que a pesquisa do MediaWiki não encontra
	var TABELAS_PESQUISA = [
		{ tabela: 'Jogadores', ordem: 'jogos DESC' },
		{ tabela: 'Treinadores', ordem: '_pageName' },
		{ tabela: 'Epocas', ordem: '_pageName DESC' },
		{ tabela: 'Jogos', ordem: 'data DESC' }
	];

	function procurarNoNome( api, termo, limite ) {
		var limpo = termo.replace( /["\\%_]/g, '' );
		if ( !limpo ) {
			return $.Deferred().resolve( [] ).promise();
		}
		var pedidos = TABELAS_PESQUISA.map( function ( t ) {
			return api.get( {
				action: 'cargoquery',
				tables: t.tabela,
				fields: '_pageName=p',
				where: '_pageName LIKE "%' + limpo + '%"',
				order_by: t.ordem,
				limit: limite || 8
			} ).then( function ( r ) {
				return ( r.cargoquery || [] ).map( function ( x ) {
					return x.title.p;
				} );
			}, function () {
				return [];
			} );
		} );
		return $.when.apply( $, pedidos ).then( function () {
			return Array.prototype.concat.apply( [], Array.prototype.slice.call( arguments ) );
		} );
	}

	// junta os resultados de 4 pesquisas, por ordem de relevância e sem repetidos
	function procurar( api, termo ) {
		var principal = mw.config.get( 'wgIsMainPage' ) ? mw.config.get( 'wgTitle' ) : '';
		var lista = function ( r, chave ) {
			return ( r.query && r.query[ chave ] ? r.query[ chave ] : [] ).map( function ( x ) {
				return x.title;
			} );
		};
		return $.when(
			// 1. títulos que COMEÇAM pelo que se escreveu ("Ricardo" → Ricardo Horta)
			api.get( { action: 'query', list: 'prefixsearch', pssearch: termo, pslimit: 5, psnamespace: 0 } ),
			// 2. títulos que CONTÊM as palavras ("Benfica" → 2021-05-23 SC Braga vs SL Benfica)
			api.get( { action: 'query', list: 'search', srsearch: termo, srwhat: 'title', srnamespace: 0, srlimit: 8 } ),
			// 3. nomes que CONTÊM o texto em qualquer posição ("ui" → Rui Duarte)
			procurarNoNome( api, termo, 6 ),
			// 4. páginas que falam disso no texto ("Taça de Portugal" → jogos dessa competição)
			api.get( { action: 'query', list: 'search', srsearch: termo, srwhat: 'text', srnamespace: 0, srlimit: 8 } )
		).then( function ( a, b, nomes, c ) {
			var vistos = {};
			return lista( a[ 0 ], 'prefixsearch' ).concat( lista( b[ 0 ], 'search' ), nomes, lista( c[ 0 ], 'search' ) )
				.filter( function ( t ) {
					if ( vistos[ t ] || t === principal ) {
						return false;
					}
					vistos[ t ] = true;
					return true;
				} )
				.slice( 0, MAX_RESULTADOS );
		}, function () {
			return [];
		} );
	}

	// escreve o título com a parte que coincide com a pesquisa a negrito
	function tituloRealcado( titulo, termo ) {
		var span = el( 'span', { class: 'rb-pesq-item__titulo' } );
		var i = titulo.toLowerCase().indexOf( termo.toLowerCase() );
		if ( !termo || i < 0 ) {
			span.textContent = titulo;
			return span;
		}
		span.appendChild( document.createTextNode( titulo.slice( 0, i ) ) );
		span.appendChild( el( 'b', { text: titulo.slice( i, i + termo.length ) } ) );
		span.appendChild( document.createTextNode( titulo.slice( i + termo.length ) ) );
		return span;
	}

	function criarPesquisas() {
		document.querySelectorAll( '.rb-pp-pesquisa' ).forEach( function ( caixa ) {
			var api = new mw.Api();
			var input = el( 'input', {
				type: 'search',
				name: 'search',
				placeholder: caixa.getAttribute( 'data-placeholder' ) || 'Pesquisar…',
				'aria-label': 'Pesquisar no wiki',
				autocomplete: 'off',
				role: 'combobox',
				'aria-expanded': 'false'
			} );
			var form = el( 'form', { action: mw.util.wikiScript(), role: 'search' }, [
				el( 'input', { type: 'hidden', name: 'title', value: 'Special:Search' } ),
				el( 'span', { html: ICON_LUPA } ),
				input
			] );
			var resultados = el( 'div', { class: 'rb-pesq-resultados', role: 'listbox' } );
			var todos = el( 'a', { class: 'rb-pesq-todos', href: '#' } );
			var lista = el( 'div', { class: 'rb-pesq-lista', hidden: 'hidden' }, [ resultados, todos ] );

			caixa.innerHTML = '';
			caixa.appendChild( form );
			caixa.appendChild( lista );

			var ativo = -1;
			var pedido = 0;
			var cache = {};
			var espera;

			function abrir() {
				lista.hidden = false;
				form.classList.add( 'rb-aberta' );
				input.setAttribute( 'aria-expanded', 'true' );
			}
			function fechar() {
				lista.hidden = true;
				form.classList.remove( 'rb-aberta' );
				input.setAttribute( 'aria-expanded', 'false' );
				ativo = -1;
			}
			function itens() {
				return resultados.querySelectorAll( '.rb-pesq-item' );
			}
			function marcar( i ) {
				var todosItens = itens();
				todosItens.forEach( function ( it, n ) {
					it.classList.toggle( 'rb-ativo', n === i );
				} );
				ativo = i;
				if ( todosItens[ i ] ) {
					todosItens[ i ].scrollIntoView( { block: 'nearest' } );
				}
			}

			function mostrar( termo, titulos, info ) {
				resultados.innerHTML = '';
				ativo = -1;
				if ( !titulos.length ) {
					resultados.appendChild( el( 'div', { class: 'rb-pesq-vazio', text: 'Nenhum resultado para «' + termo + '».' } ) );
				}
				titulos.forEach( function ( t ) {
					var dados = info[ t ];
					resultados.appendChild( el( 'a', { class: 'rb-pesq-item', href: mw.util.getUrl( t ), role: 'option' }, [
						icone( dados, 36 ),
						el( 'span', { class: 'rb-pesq-item__texto' }, [
							tituloRealcado( t, termo ),
							el( 'span', {
								class: 'rb-pesq-item__tipo',
								text: [ TIPOS[ dados.tipo ], dados.detalhe ].filter( Boolean ).join( ' · ' )
							} )
						] )
					] ) );
				} );
				todos.textContent = '';
				todos.appendChild( document.createTextNode( 'Pesquisar ' ) );
				todos.appendChild( el( 'b', { text: '«' + termo + '»' } ) );
				todos.appendChild( document.createTextNode( ' em todo o wiki' ) );
				todos.href = mw.util.getUrl( 'Special:Search', { search: termo, fulltext: 1 } );
				// sem resultados não faz sentido sugerir a pesquisa completa
				todos.hidden = !titulos.length;
				abrir();
			}

			function atualizar() {
				var termo = input.value.trim();
				if ( termo.length < 2 ) {
					fechar();
					return;
				}
				if ( cache[ termo ] ) {
					mostrar( termo, cache[ termo ].titulos, cache[ termo ].info );
					return;
				}
				var este = ++pedido;
				procurar( api, termo ).then( function ( titulos ) {
					return identificar( api, titulos ).then( function ( info ) {
						cache[ termo ] = { titulos: titulos, info: info };
						if ( este === pedido && input.value.trim() === termo ) {
							mostrar( termo, titulos, info );
						}
					} );
				} );
			}

			input.addEventListener( 'input', function () {
				clearTimeout( espera );
				espera = setTimeout( atualizar, 220 ); // espera que se pare de escrever
			} );
			input.addEventListener( 'focus', function () {
				if ( input.value.trim().length >= 2 ) {
					atualizar();
				}
			} );
			input.addEventListener( 'keydown', function ( e ) {
				var n = itens().length;
				if ( e.key === 'ArrowDown' && !lista.hidden ) {
					e.preventDefault();
					marcar( Math.min( ativo + 1, n - 1 ) );
				} else if ( e.key === 'ArrowUp' && !lista.hidden ) {
					e.preventDefault();
					marcar( Math.max( ativo - 1, -1 ) );
				} else if ( e.key === 'Enter' && ativo >= 0 ) {
					e.preventDefault();
					location.href = itens()[ ativo ].href;
				} else if ( e.key === 'Escape' ) {
					fechar();
				}
			} );
			// clicar fora da pesquisa fecha a lista
			document.addEventListener( 'click', function ( e ) {
				if ( !caixa.contains( e.target ) ) {
					fechar();
				}
			} );
		} );
	}

	/* ------------------------------------------------------------------
	   8. Páginas vistas recentemente (usadas nas sugestões)
	   Guarda no browser de cada pessoa as últimas 12 páginas de conteúdo
	   que abriu. Não sai do computador dela e não vai para o servidor.
	   ------------------------------------------------------------------ */
	var CHAVE_VISTOS = 'rb-vistos-recentemente';

	function lerVistos() {
		try {
			return JSON.parse( localStorage.getItem( CHAVE_VISTOS ) ) || [];
		} catch ( e ) {
			return [];
		}
	}

	function registarVisita() {
		var c = mw.config;
		if ( c.get( 'wgNamespaceNumber' ) !== 0 || c.get( 'wgAction' ) !== 'view' ||
			!c.get( 'wgIsArticle' ) || c.get( 'wgIsMainPage' ) || !c.get( 'wgArticleId' ) ) {
			return;
		}
		var titulo = c.get( 'wgTitle' );
		var vistos = lerVistos().filter( function ( t ) {
			return t !== titulo;
		} );
		vistos.unshift( titulo );
		try {
			localStorage.setItem( CHAVE_VISTOS, JSON.stringify( vistos.slice( 0, 12 ) ) );
		} catch ( e ) {}
	}

	/* ------------------------------------------------------------------
	   9. Sugestões da Página Principal (automáticas, só páginas que existem)
	   Ordem de prioridade (até 4 sugestões):
	     1. Os teus favoritos  → páginas vigiadas (☆), se houver sessão
	     2. Vistos recentemente → guardados por registarVisita() (secção 8)
	     3. Descobrir           → jogadores marcantes e finais, ao acaso
	   O rótulo ("Os teus favoritos:", …) vem da primeira fonte usada.
	   Cada sugestão mostra a cara (jogador/treinador) ou o ícone do tipo de página.
	   ------------------------------------------------------------------ */
	var MAX_SUGESTOES = 4;

	function baralhar( lista ) {
		for ( var i = lista.length - 1; i > 0; i-- ) {
			var j = Math.floor( Math.random() * ( i + 1 ) );
			var t = lista[ i ];
			lista[ i ] = lista[ j ];
			lista[ j ] = t;
		}
		return lista;
	}

	function favoritos( api ) {
		if ( mw.user.isAnon() ) {
			return $.Deferred().resolve( [] ).promise();
		}
		return api.get( {
			action: 'query',
			generator: 'watchlistraw',
			gwrnamespace: 0,
			gwrlimit: 50,
			prop: 'info',
			meta: 'siteinfo',   // para sabermos o nome da Página Principal e a excluirmos
			siprop: 'general'
		} ).then( function ( r ) {
			var principal = r.query && r.query.general ? r.query.general.mainpage : '';
			var paginas = r.query && r.query.pages ? Object.keys( r.query.pages ).map( function ( k ) {
				return r.query.pages[ k ];
			} ) : [];
			return baralhar( paginas.filter( function ( p ) {
				return p.missing === undefined && p.title !== principal;
			} ).map( function ( p ) {
				return p.title;
			} ) );
		}, function () {
			return [];
		} );
	}

	function recentes( api ) {
		var vistos = lerVistos();
		if ( !vistos.length ) {
			return $.Deferred().resolve( [] ).promise();
		}
		// confirma que as páginas ainda existem (podem ter sido apagadas ou movidas)
		return api.get( { action: 'query', titles: vistos.join( '|' ), prop: 'info' } ).then( function ( r ) {
			var existe = {};
			Object.keys( r.query.pages ).forEach( function ( k ) {
				var p = r.query.pages[ k ];
				if ( p.missing === undefined ) {
					existe[ p.title ] = true;
				}
			} );
			return vistos.filter( function ( t ) {
				return existe[ t ];
			} );
		}, function () {
			return [];
		} );
	}

	function descobrir( api ) {
		var jogadores = api.get( {
			action: 'cargoquery',
			tables: 'Jogadores',
			fields: '_pageName=p',
			where: 'foto IS NOT NULL AND jogos>100',
			limit: 200
		} );
		var finais = api.get( {
			action: 'cargoquery',
			tables: 'Jogos',
			fields: '_pageName=p',
			where: 'fase="Final"',
			limit: 100
		} );
		return $.when( jogadores, finais ).then( function ( j, f ) {
			var nomes = function ( r ) {
				return ( r[ 0 ].cargoquery || [] ).map( function ( x ) {
					return x.title.p;
				} );
			};
			// 3 jogadores marcantes + 1 final, ao acaso
			return baralhar( nomes( j ) ).slice( 0, 3 ).concat( baralhar( nomes( f ) ).slice( 0, 1 ) );
		}, function () {
			return [];
		} );
	}

	var ROTULOS = {
		favorito: 'Os teus favoritos:',
		recente: 'Continuar a ler:',
		descobrir: 'Descobrir:'
	};
	var DICAS = {
		favorito: 'Nas tuas páginas vigiadas',
		recente: 'Visitaste recentemente',
		descobrir: 'Sugestão para descobrir'
	};

	function criarSugestoes() {
		var caixa = document.querySelector( '.rb-pp-sugestoes' );
		if ( !caixa ) {
			return;
		}
		var api = new mw.Api();
		$.when( favoritos( api ), recentes( api ), descobrir( api ) ).then( function ( fav, rec, desc ) {
			var escolhidas = [];
			var usados = {};
			[ [ 'favorito', fav ], [ 'recente', rec ], [ 'descobrir', desc ] ].forEach( function ( fonte ) {
				fonte[ 1 ].forEach( function ( titulo ) {
					if ( escolhidas.length < MAX_SUGESTOES && !usados[ titulo ] ) {
						usados[ titulo ] = true;
						escolhidas.push( { titulo: titulo, tipo: fonte[ 0 ] } );
					}
				} );
			} );
			if ( !escolhidas.length ) {
				return; // fica o que a predefinição já mostrava
			}

			// saber o que é cada sugestão, para mostrar a cara ou o ícone certo
			identificar( api, escolhidas.map( function ( s ) {
				return s.titulo;
			} ) ).then( function ( info ) {
				caixa.innerHTML = '';
				caixa.appendChild( el( 'span', {
					class: 'rb-pp-sugestoes__rotulo',
					text: ROTULOS[ escolhidas[ 0 ].tipo ]
				} ) );
				escolhidas.forEach( function ( s ) {
					caixa.appendChild( el( 'a', {
						href: mw.util.getUrl( s.titulo ),
						class: 'rb-sug',
						title: DICAS[ s.tipo ] + ': ' + s.titulo
					}, [ icone( info[ s.titulo ], 22 ), el( 'span', { class: 'rb-sug__texto', text: s.titulo } ) ] ) );
				} );
				caixa.classList.add( 'rb-pp-sugestoes--pronta' );
			} );
		} );
	}

	/* ------------------------------------------------------------------
	   10. Sessão iniciada
	   Permite ao CSS mostrar coisas só a editores (ex.: "Editar a página
	   principal", que está escondido para os visitantes).
	   ------------------------------------------------------------------ */
	function marcarSessao() {
		if ( !mw.user.isAnon() ) {
			document.documentElement.classList.add( 'rb-com-sessao' );
		}
	}

	/* ------------------------------------------------------------------
	   11. Modo claro
	   O Vector segue o modo escuro do sistema operativo ("Cor: Automático")
	   e pinta alguns elementos com cores escuras por cima dos estilos do site.
	   Como o site só tem versão clara, o modo claro fica fixo.
	   ------------------------------------------------------------------ */
	function forcarModoClaro() {
		var html = document.documentElement;
		html.classList.remove( 'skin-theme-clientpref-os', 'skin-theme-clientpref-night' );
		html.classList.add( 'skin-theme-clientpref-day' );
	}

	/* ------------------------------------------------------------------
	   12. Ícone do separador (favicon)
	   O ícone "oficial" é definido no servidor ($wgFavicon). Enquanto não
	   for mudado lá, trocamos aqui pelo símbolo do clube, desenhado num
	   quadrado para não ficar esticado.
	   ------------------------------------------------------------------ */
	function trocarFavicon() {
		var img = new Image();
		img.onload = function () {
			var lado = 64;
			var tela = document.createElement( 'canvas' );
			tela.width = tela.height = lado;
			var escala = Math.min( lado / img.width, lado / img.height );
			var w = img.width * escala;
			var h = img.height * escala;
			tela.getContext( '2d' ).drawImage( img, ( lado - w ) / 2, ( lado - h ) / 2, w, h );
			var url;
			try {
				url = tela.toDataURL( 'image/png' );
			} catch ( e ) {
				url = img.src;
			}
			document.querySelectorAll( 'link[rel~="icon"], link[rel="shortcut icon"]' ).forEach( function ( l ) {
				l.remove();
			} );
			document.head.appendChild( el( 'link', { rel: 'icon', type: 'image/png', href: url } ) );
		};
		img.src = enderecoFicheiro( RB.logo );
	}

	/* ------------------------------------------------------------------
	   13. Página Principal — funções comuns às secções
	   ------------------------------------------------------------------ */
	var MESES = [ 'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho',
		'agosto', 'setembro', 'outubro', 'novembro', 'dezembro' ];

	// pedido à tabela Cargo; devolve só as linhas
	function cargo( api, pedido ) {
		pedido.action = 'cargoquery';
		pedido.limit = pedido.limit || 50;
		return api.get( pedido ).then( function ( r ) {
			return ( r.cargoquery || [] ).map( function ( x ) {
				return x.title;
			} );
		}, function () {
			return [];
		} );
	}

	// "2016-17, …, 2025-26" → "2016–2026"
	function intervaloEpocas( epocas ) {
		var anos = ( epocas || '' ).match( /\d{4}-\d{2}/g );
		if ( !anos ) {
			return '';
		}
		var inicio = anos[ 0 ].slice( 0, 4 );
		var ultima = anos[ anos.length - 1 ];
		var fim = String( Number( ultima.slice( 0, 4 ) ) + 1 );
		return inicio === fim ? inicio : inicio + '–' + fim;
	}

	// promessa que termina quando a imagem acabar de carregar (ou falhar)
	function esperarImagem( img ) {
		return new Promise( function ( resolver ) {
			if ( img.complete ) {
				resolver();
				return;
			}
			img.addEventListener( 'load', resolver, { once: true } );
			img.addEventListener( 'error', resolver, { once: true } );
		} );
	}

	/* ------------------------------------------------------------------
	   14. Página Principal — "Neste dia"
	   Jogos oficiais jogados neste dia (em qualquer ano) e jogadores que
	   nasceram neste dia. Mostra até 4 entradas, ordenadas por ano.
	   ------------------------------------------------------------------ */
	function textoJogo( j ) {
		var onde = { Casa: 'em casa', Fora: 'fora' }[ j.l ] || '';
		var placar = 'SC Braga ' + j.gb + '–' + j.ga + ' ' + j.adv;
		var tipo = j.r || 'Jogo';
		return tipo + ( onde ? ' ' + onde : '' ) + ': ' + placar + ( j.c ? ' (' + j.c + ')' : '' ) + '.';
	}

	function criarNesteDia( api ) {
		var caixa = document.querySelector( '.rb-pp-neste-dia' );
		if ( !caixa ) {
			return;
		}
		var hoje = new Date();
		var mes = ( '0' + ( hoje.getMonth() + 1 ) ).slice( -2 );
		var dia = ( '0' + hoje.getDate() ).slice( -2 );
		caixa.querySelector( '.rb-pp-neste-dia__data' ).textContent = '· ' + hoje.getDate() + ' de ' + MESES[ hoje.getMonth() ];
		var padrao = '"%-' + mes + '-' + dia + '"';

		$.when(
			cargo( api, {
				tables: 'Jogos',
				fields: '_pageName=p,data=d,adversario=adv,local=l,resultado=r,golos_braga=gb,golos_adversario=ga,competicao=c',
				where: 'data LIKE ' + padrao + ' AND tipo="Oficial" AND golos_braga IS NOT NULL',
				limit: 200
			} ),
			cargo( api, {
				tables: 'Jogadores',
				fields: '_pageName=p,data_nascimento=d,posicao=pos,jogos=j',
				where: 'data_nascimento LIKE ' + padrao,
				order_by: 'jogos DESC',
				limit: 5
			} )
		).then( function ( jogos, nascimentos ) {
			// 3 jogos ao acaso (vitórias primeiro) + o jogador com mais jogos nascido hoje
			var vitorias = baralhar( jogos.filter( function ( j ) {
				return j.r === 'Vitória';
			} ) );
			var outros = baralhar( jogos.filter( function ( j ) {
				return j.r !== 'Vitória';
			} ) );
			var escolhidos = vitorias.concat( outros ).slice( 0, nascimentos.length ? 3 : 4 ).map( function ( j ) {
				return { ano: j.d.slice( 0, 4 ), pagina: j.p, texto: textoJogo( j ) };
			} );
			if ( nascimentos.length ) {
				var n = nascimentos[ 0 ];
				escolhidos.push( {
					ano: n.d.slice( 0, 4 ),
					pagina: n.p,
					texto: 'Nasce ' + n.p + ( n.pos ? ', ' + n.pos.toLowerCase() : '' ) +
						( n.j ? ' com ' + n.j + ' jogos pelo clube' : '' ) + '.'
				} );
			}
			escolhidos.sort( function ( a, b ) {
				return a.ano - b.ano;
			} );

			var lista = caixa.querySelector( '.rb-pp-neste-dia__lista' );
			lista.innerHTML = '';
			if ( !escolhidos.length ) {
				lista.appendChild( el( 'p', { class: 'rb-pp-neste-dia__vazio', text: 'Ainda não há registos para este dia.' } ) );
				return;
			}
			escolhidos.forEach( function ( e ) {
				lista.appendChild( el( 'a', { class: 'rb-pp-efemeride', href: mw.util.getUrl( e.pagina ) }, [
					el( 'span', { class: 'rb-pp-efemeride__ano', text: e.ano } ),
					el( 'span', { class: 'rb-pp-efemeride__texto', text: e.texto } )
				] ) );
			} );
		} );
	}

	/* ------------------------------------------------------------------
	   15. Página Principal — "Quem fez a história"
	   Carrossel de cromos (4 de cada vez), que anda sozinho, se arrasta
	   e tem setas dos lados; filtros por posição e treinadores; os
	   cartões mudam a cada visita.
	   ------------------------------------------------------------------ */
	var FILTROS_FIGURAS = [
		{ id: 'todas', texto: 'Todas' },
		{ id: 'Avançado', texto: 'Avançados' },
		{ id: 'Médio', texto: 'Médios' },
		{ id: 'Defesa', texto: 'Defesas' },
		{ id: 'Guarda-redes', texto: 'Guarda-redes' },
		{ id: 'treinadores', texto: 'Treinadores' }
	];

	// cartão ("cromo"): a foto enche o cartão; a função (Jogador/Treinador) no canto superior direito
	function cartaoFigura( f ) {
		var media = el( 'span', { class: 'rb-figura__media' + ( f.foto ? '' : ' rb-figura__media--sem-foto' ) } );
		media.appendChild( fotoPessoa( f.foto, 'rb-figura__foto' ) );
		if ( f.numero ) {
			media.appendChild( el( 'span', { class: 'rb-figura__numero' }, [
				el( 'b', { text: f.numero } ),
				el( 'span', { text: f.unidade } )
			] ) );
		}
		media.appendChild( el( 'span', { class: 'rb-etiqueta', text: f.etiqueta } ) );
		return el( 'a', { class: 'rb-figura', href: mw.util.getUrl( f.pagina ) }, [
			media,
			el( 'span', { class: 'rb-figura__nome', text: f.pagina } ),
			el( 'span', { class: 'rb-figura__info', text: f.info } )
		] );
	}

	// páginas marcadas como figura (figura=true na infobox do jogador ou do treinador)
	var CATEGORIA_FIGURAS = 'Categoria:Figuras do SC Braga';
	var pedidoFiguras = null;
	function membrosFiguras( api ) {
		if ( !pedidoFiguras ) {
			pedidoFiguras = api.get( { action: 'query', list: 'categorymembers', cmtitle: CATEGORIA_FIGURAS, cmnamespace: 0, cmlimit: 500, formatversion: 2 } ).then( function ( r ) {
				return ( r.query && r.query.categorymembers || [] ).map( function ( m ) {
					return m.title;
				} );
			}, function () {
				return [];
			} );
		}
		return pedidoFiguras;
	}

	// devolve uma promessa que termina quando os cartões e as fotos estiverem prontos
	function criarFiguras( api ) {
		var grelha = document.querySelector( '.rb-pp-figuras' );
		var filtros = document.querySelector( '.rb-pp-filtros' );
		if ( !grelha || !filtros ) {
			return Promise.resolve();
		}
		// as figuras são as páginas marcadas com figura=true (categoria "Figuras do SC Braga");
		// enquanto não houver nenhuma marcada, usam-se os jogadores com mais jogos
		return membrosFiguras( api ).then( function ( marcadas ) {
			var soMarcadas = marcadas.length ? '_pageName IN (' + marcadas.map( entreAspas ).join( ',' ) + ')' : '';
			return $.when(
				cargo( api, {
					tables: 'Jogadores',
					fields: '_pageName=p,foto=f,posicao=pos,jogos=j,golos=g,epocas=e',
					where: soMarcadas || 'foto IS NOT NULL AND jogos>=100',
					order_by: 'jogos DESC',
					limit: 200
				} ),
				cargo( api, {
					tables: 'Treinadores',
					fields: '_pageName=p,foto=f,epocas=e',
					where: soMarcadas || 'foto IS NOT NULL',
					limit: 200
				} )
			).then( function ( j, tr ) {
				return [ j, tr ];
			} );
		} ).then( function ( listas ) {
			var jogadores = listas[ 0 ], treinadores = listas[ 1 ];
			jogadores = jogadores.map( function ( j ) {
				return {
					pagina: j.p, foto: j.f, posicao: j.pos,
					etiqueta: 'Jogador',
					numero: j.j, unidade: 'jogos',
					info: [ j.pos, intervaloEpocas( j.e ) ].filter( Boolean ).join( ' · ' )
				};
			} );
			treinadores = treinadores.map( function ( t ) {
				var n = ( t.e || '' ).split( ',' ).filter( Boolean ).length;
				return {
					pagina: t.p, foto: t.f, epocas: n,
					etiqueta: 'Treinador',
					numero: String( n ), unidade: n === 1 ? 'época' : 'épocas',
					info: [ 'Treinador', intervaloEpocas( t.e ) ].filter( Boolean ).join( ' · ' )
				};
			} ).sort( function ( a, b ) {
				return b.epocas - a.epocas;
			} );

			function escolher( id ) {
				if ( id === 'todas' ) {
					return baralhar( jogadores.slice( 0, 40 ) ).slice( 0, 12 )
						.concat( baralhar( treinadores.slice( 0, 8 ) ).slice( 0, 3 ) );
				}
				if ( id === 'treinadores' ) {
					return baralhar( treinadores.slice( 0, 20 ) ).slice( 0, 15 );
				}
				return baralhar( jogadores.filter( function ( j ) {
					return j.posicao === id;
				} ).slice( 0, 30 ) ).slice( 0, 15 );
			}

			function mostrar( id ) {
				filtros.querySelectorAll( 'button' ).forEach( function ( b ) {
					b.setAttribute( 'aria-selected', b.dataset.id === id ? 'true' : 'false' );
				} );
				grelha.innerHTML = '';
				escolher( id ).forEach( function ( f ) {
					grelha.appendChild( cartaoFigura( f ) );
				} );
				grelha.scrollLeft = 0;
			}

			// carrossel: 5 cartões de cada vez; anda sozinho, arrasta-se e tem setas dos lados
			grelha.classList.add( 'rb-pp-figuras--carrossel' );
			var moldura = el( 'div', { class: 'rb-pp-carrossel' } );
			grelha.parentNode.insertBefore( moldura, grelha );
			moldura.appendChild( grelha );
			function avancar( sentido ) {
				var fim = grelha.scrollLeft + grelha.clientWidth >= grelha.scrollWidth - 4;
				var inicio = grelha.scrollLeft <= 4;
				if ( sentido > 0 && fim ) {
					grelha.scrollTo( { left: 0, behavior: 'smooth' } );
				} else if ( sentido < 0 && inicio ) {
					grelha.scrollTo( { left: grelha.scrollWidth, behavior: 'smooth' } );
				} else {
					grelha.scrollBy( { left: sentido * grelha.clientWidth, behavior: 'smooth' } );
				}
			}
			[ [ -1, 'Figuras anteriores', ICON_CHEVRON_ESQ, 'rb-pp-carrossel__seta--esq' ], [ 1, 'Figuras seguintes', ICON_CHEVRON_DIR, 'rb-pp-carrossel__seta--dir' ] ].forEach( function ( s ) {
				var b = el( 'button', { type: 'button', class: 'rb-pp-seta rb-pp-carrossel__seta ' + s[ 3 ], 'aria-label': s[ 1 ], html: s[ 2 ] } );
				b.addEventListener( 'click', function () {
					avancar( s[ 0 ] );
					reiniciar();
				} );
				moldura.appendChild( b );
			} );
			// anda sozinho a cada 6 segundos (para enquanto o rato está por cima)
			var relogio = null;
			function reiniciar() {
				clearInterval( relogio );
				relogio = setInterval( function () {
					if ( !moldura.matches( ':hover' ) && !document.hidden ) {
						avancar( 1 );
					}
				}, 6000 );
			}
			reiniciar();
			// arrastar com o rato (no telemóvel o dedo já faz deslizar)
			var arrasto = null;
			grelha.addEventListener( 'pointerdown', function ( e ) {
				if ( e.pointerType !== 'mouse' ) {
					return;
				}
				arrasto = { x: e.clientX, inicio: grelha.scrollLeft, moveu: false };
				grelha.classList.add( 'rb-pp-figuras--a-arrastar' );
			} );
			window.addEventListener( 'pointermove', function ( e ) {
				if ( arrasto ) {
					var dx = e.clientX - arrasto.x;
					if ( Math.abs( dx ) > 4 ) {
						arrasto.moveu = true;
					}
					grelha.scrollLeft = arrasto.inicio - dx;
				}
			} );
			window.addEventListener( 'pointerup', function () {
				if ( arrasto ) {
					var largura = grelha.querySelector( '.rb-figura' ) ? grelha.querySelector( '.rb-figura' ).offsetWidth + 16 : grelha.clientWidth;
					var alvo = Math.round( grelha.scrollLeft / largura ) * largura;
					grelha.classList.remove( 'rb-pp-figuras--a-arrastar' );
					grelha.scrollTo( { left: alvo, behavior: 'smooth' } );
					grelha.dataset.arrastou = arrasto.moveu ? 'sim' : '';
					arrasto = null;
					reiniciar();
				}
			} );
			// um arrasto não abre o cartão
			grelha.addEventListener( 'click', function ( e ) {
				if ( grelha.dataset.arrastou ) {
					e.preventDefault();
					grelha.dataset.arrastou = '';
				}
			}, true );
			grelha.addEventListener( 'dragstart', function ( e ) {
				e.preventDefault();
			} );

			FILTROS_FIGURAS.forEach( function ( f ) {
				var b = el( 'button', { type: 'button', role: 'tab', class: 'rb-filtro', 'data-id': f.id, text: f.texto } );
				b.addEventListener( 'click', function () {
					mostrar( f.id );
				} );
				filtros.appendChild( b );
			} );
			mostrar( 'todas' );
			// espera só pelas fotos que se veem logo
			return Promise.all( Array.prototype.slice.call( grelha.querySelectorAll( 'img' ), 0, 4 ).map( esperarImagem ) );
		} );
	}

	/* ------------------------------------------------------------------
	   16. Página Principal — carrossel do "Artigo em destaque"
	   Mostra um slide de cada vez, com setas e o contador "1 / 4".
	   ------------------------------------------------------------------ */
	var ICON_CHEVRON_ESQ = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="m15 18-6-6 6-6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>';
	var ICON_CHEVRON_DIR = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="m9 18 6-6-6-6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>';

	function criarCarrossel() {
		var caixa = document.querySelector( '.rb-pp-destaque' );
		if ( !caixa ) {
			return;
		}
		var slides = caixa.querySelectorAll( '.rb-pp-slide' );
		if ( slides.length < 2 ) {
			return;
		}
		var atual = 0;
		function ir( i ) {
			atual = ( i + slides.length ) % slides.length;
			slides.forEach( function ( s, n ) {
				s.classList.toggle( 'rb-ativo', n === atual );
			} );
		}
		slides.forEach( function ( s, n ) {
			var anterior = el( 'button', { type: 'button', class: 'rb-pp-seta', 'aria-label': 'Destaque anterior', html: ICON_CHEVRON_ESQ } );
			var seguinte = el( 'button', { type: 'button', class: 'rb-pp-seta', 'aria-label': 'Destaque seguinte', html: ICON_CHEVRON_DIR } );
			anterior.addEventListener( 'click', function () {
				ir( atual - 1 );
			} );
			seguinte.addEventListener( 'click', function () {
				ir( atual + 1 );
			} );
			var nav = s.querySelector( '.rb-pp-slide__nav' );
			nav.appendChild( anterior );
			nav.appendChild( el( 'span', { text: ( n + 1 ) + ' / ' + slides.length } ) );
			nav.appendChild( seguinte );
		} );
		caixa.classList.add( 'rb-pp-destaque--carrossel' );
		ir( 0 );
	}

	/* ------------------------------------------------------------------
	   17. Página Principal — "Artigos que precisam de ajuda"
	   Uma página ao acaso de cada categoria em RB.ajuda.
	   ------------------------------------------------------------------ */
	function criarAjuda( api ) {
		var caixa = document.querySelector( '.rb-pp-ajuda__itens' );
		if ( !caixa ) {
			return;
		}
		var pedidos = RB.ajuda.map( function ( a ) {
			return api.get( {
				action: 'query',
				list: 'categorymembers',
				cmtitle: 'Category:' + a.categoria,
				cmnamespace: 0,
				cmlimit: 200
			} ).then( function ( r ) {
				var membros = r.query.categorymembers;
				if ( !membros.length ) {
					return null;
				}
				return { item: a, pagina: membros[ Math.floor( Math.random() * membros.length ) ].title };
			}, function () {
				return null;
			} );
		} );
		$.when.apply( $, pedidos ).then( function () {
			var vistas = {};
			var escolhidos = Array.prototype.slice.call( arguments ).filter( function ( e ) {
				// a mesma página pode estar em duas categorias: só aparece uma vez
				if ( !e || vistas[ e.pagina ] ) {
					return false;
				}
				vistas[ e.pagina ] = true;
				return true;
			} ).slice( 0, 4 );
			if ( !escolhidos.length ) {
				return;
			}
			caixa.innerHTML = '';
			escolhidos.forEach( function ( e ) {
				caixa.appendChild( el( 'a', { class: 'rb-pp-ajuda__item', href: mw.util.getUrl( e.pagina ) }, [
					el( 'span', { class: 'rb-pp-ajuda__titulo', text: e.pagina } ),
					el( 'span', { class: 'rb-pp-ajuda__desc', text: e.item.descricao } ),
					el( 'span', { class: 'rb-pp-etiquetas' }, [
						el( 'span', { class: 'rb-etiqueta', text: e.item.modalidade || 'Futebol' } ),
						el( 'span', { class: 'rb-etiqueta rb-etiqueta--aviso', text: e.item.problema } )
					] )
				] ) );
			} );
		} );
	}

	/* ------------------------------------------------------------------
	   18. Página de pesquisa completa (Especial:Pesquisar)
	   - cabeçalho próprio: "Resultados para «…»" e o total de resultados
	     (sem barra de pesquisa: a pesquisa faz-se no header ou no hero);
	   - uma só lista com todas as páginas que contêm o texto: primeiro as
	     que o têm no nome (também a meio: "ui" → Rui Duarte), depois as
	     que o têm no conteúdo;
	   - 10 resultados de cada vez, em duas colunas, com "Ver mais"
	     (como na página Figuras);
	   - cada resultado ganha a cara ou o ícone do tipo de página, e o
	     excerto perde o código das predefinições (|nome=…, {{, [[ …).
	   ------------------------------------------------------------------ */
	var RESULTADOS_POR_PAGINA = 10;

	function limparExcerto( no ) {
		var andar = document.createTreeWalker( no, NodeFilter.SHOW_TEXT );
		var textos = [];
		while ( andar.nextNode() ) {
			textos.push( andar.currentNode );
		}
		textos.forEach( function ( t, i ) {
			var texto = t.nodeValue
				.replace( /\|\s*[\wÀ-ú]+\s*=\s*/g, ' · ' )
				.replace( /\{\{[^|}]*\|?|\}\}|\[\[|\]\]|'''?|<[^>]*>|==+/g, '' )
				.replace( /\s*·\s*·\s*/g, ' · ' );
			// só o início do excerto perde o separador; no meio, separa os valores ("André Horta · Ricardo Horta")
			t.nodeValue = i === 0 ? texto.replace( /^\s*·\s*/, '' ) : texto;
		} );
	}

	// todas as páginas com o texto no conteúdo, com o excerto onde aparece
	function procurarNoConteudo( api, termo ) {
		var paginas = [];
		function pedir( desde ) {
			return api.get( {
				action: 'query',
				list: 'search',
				srsearch: termo,
				srwhat: 'text',
				srnamespace: 0,
				srlimit: 'max',
				sroffset: desde,
				srprop: 'snippet'
			} ).then( function ( r ) {
				( r.query && r.query.search || [] ).forEach( function ( x ) {
					paginas.push( { titulo: x.title, excerto: x.snippet } );
				} );
				var seguinte = r[ 'continue' ] && r[ 'continue' ].sroffset;
				return seguinte ? pedir( seguinte ) : paginas;
			}, function () {
				return paginas;
			} );
		}
		return pedir( 0 );
	}

	// todas as páginas com o texto no nome (pesquisa por título + tabelas Cargo)
	function procurarNoTitulo( api, termo ) {
		return $.when(
			api.get( { action: 'query', list: 'search', srsearch: termo, srwhat: 'title', srnamespace: 0, srlimit: 'max', srprop: '' } )
				.then( function ( r ) {
					return ( r.query && r.query.search || [] ).map( function ( x ) {
						return x.title;
					} );
				}, function () {
					return [];
				} ),
			procurarNoNome( api, termo, 500 )
		).then( function ( titulos, nomes ) {
			// os que COMEÇAM pelo texto vêm primeiro
			var inicio = termo.toLowerCase();
			var todos = titulos.concat( nomes );
			return todos.filter( function ( t ) {
				return t.toLowerCase().indexOf( inicio ) === 0;
			} ).concat( todos );
		} );
	}

	// cara/ícone e tipo de página (Jogador · Avançado, Jogo · I Divisão · 3–0…) em cada resultado
	function identificarResultados( api, itens ) {
		var titulos = itens.map( function ( li ) {
			return li.dataset.titulo;
		} );
		if ( !titulos.length ) {
			return;
		}
		identificar( api, titulos ).then( function ( info ) {
			itens.forEach( function ( li ) {
				var dados = info[ li.dataset.titulo ];
				if ( !dados ) {
					return;
				}
				li.insertBefore( icone( dados, 44 ), li.firstChild );
				var cabecalho = li.querySelector( '.mw-search-result-heading' );
				var tipo = [ TIPOS[ dados.tipo ], dados.detalhe ].filter( Boolean ).join( ' · ' );
				if ( cabecalho && tipo ) {
					cabecalho.appendChild( el( 'span', { class: 'rb-pesq-item__tipo', text: tipo } ) );
				}
			} );
		} );
	}

	// um resultado, no mesmo formato que o MediaWiki usa
	function resultadoPesquisa( r ) {
		var li = el( 'li', { class: 'mw-search-result', 'data-titulo': r.titulo }, [
			el( 'div', { class: 'mw-search-result-heading' }, [
				el( 'a', { href: mw.util.getUrl( r.titulo ), title: r.titulo, text: r.titulo } )
			] )
		] );
		if ( r.excerto ) {
			// o excerto vem já escapado pela API, só com as marcas <span class="searchmatch">
			var excerto = el( 'div', { class: 'searchresult', html: r.excerto } );
			limparExcerto( excerto );
			li.appendChild( excerto );
		}
		return li;
	}

	function melhorarPesquisaCompleta( api ) {
		if ( mw.config.get( 'wgCanonicalSpecialPageName' ) !== 'Search' ) {
			return;
		}
		var termo = ( new URL( location.href ).searchParams.get( 'search' ) || '' ).trim();
		var conteudo = document.querySelector( '#mw-content-text' );
		var formulario = document.querySelector( '.mw-search-form-wrapper' );
		if ( !conteudo || !formulario ) {
			return;
		}
		document.body.classList.add( 'rb-pesquisa-completa' );

		// sem texto: só a barra, para escrever o que se procura
		if ( !termo ) {
			conteudo.insertBefore( el( 'div', { class: 'rb-pesq-topo' }, [
				el( 'h1', { class: 'rb-pesq-topo__titulo', text: 'Pesquisar no wiki' } ),
				formulario
			] ), conteudo.firstChild );
			return;
		}
		formulario.hidden = true;

		var total = el( 'p', { class: 'rb-pesq-total', text: 'A procurar…' } );
		var grelha = el( 'ul', { class: 'mw-search-results rb-pesq-grelha' } );
		var mais = el( 'button', { type: 'button', class: 'rb-filtro rb-figuras-mais', text: 'Ver mais', hidden: 'hidden' } );
		var topo = el( 'div', { class: 'rb-pesq-topo' }, [
			el( 'h1', { class: 'rb-pesq-topo__titulo' }, [
				document.createTextNode( 'Resultados para ' ),
				el( 'em', { text: '«' + termo + '»' } )
			] ),
			total
		] );
		var bloco = el( 'div', { class: 'rb-pesq-resultados-pagina' }, [ grelha, mais ] );
		var sugestao = document.querySelector( '.searchdidyoumean' );
		if ( sugestao ) {
			bloco.insertBefore( sugestao, bloco.firstChild );
		}
		conteudo.insertBefore( bloco, conteudo.firstChild );
		conteudo.insertBefore( topo, bloco );

		var resultados = [];
		var mostrados = 0;

		// acrescenta os 10 resultados seguintes
		function mostrarMais() {
			var fatia = resultados.slice( mostrados, mostrados + RESULTADOS_POR_PAGINA );
			var itens = fatia.map( resultadoPesquisa );
			itens.forEach( function ( li ) {
				grelha.appendChild( li );
			} );
			identificarResultados( api, itens );
			mostrados += fatia.length;
			total.textContent = !resultados.length ? 'Nenhum resultado para «' + termo + '».' :
				resultados.length.toLocaleString( 'pt-PT' ) + ( resultados.length === 1 ? ' resultado' : ' resultados' ) +
				( resultados.length > mostrados ? ' · a mostrar ' + mostrados : '' );
			mais.hidden = mostrados >= resultados.length;
		}
		mais.addEventListener( 'click', mostrarMais );

		$.when( procurarNoTitulo( api, termo ), procurarNoConteudo( api, termo ) ).then( function ( titulos, noConteudo ) {
			var vistos = {};
			var excertos = {};
			noConteudo.forEach( function ( r ) {
				excertos[ r.titulo ] = r.excerto;
			} );
			titulos.map( function ( t ) {
				return { titulo: t, excerto: excertos[ t ] };
			} ).concat( noConteudo ).forEach( function ( r ) {
				if ( !vistos[ r.titulo ] ) {
					vistos[ r.titulo ] = true;
					resultados.push( r );
				}
			} );
			mostrarMais();
		} );
	}

	/* ------------------------------------------------------------------
	   19. Página do jogador
	   A predefinição Infobox Jogador desenha o topo (foto, nome, números)
	   e a ficha. Aqui monta-se o resto, com os dados das fichas de jogo
	   (Cargo):
	   - separadores Resumo, Carreira, Galeria e Histórico (as edições da página);
	   - Resumo: biografia (o texto da página), marcas na história do
	     clube, momentos da carreira e jogos marcantes;
	   - Carreira: desempenho por época, por prova e por treinador, e a
	     lista de marcos;
	   - Galeria: só as fotografias com o nome do jogador, seguidas, com
	     vista ampliada ao clicar;
	   - Histórico: as edições da página, seguidas;
	   - títulos no topo, à direita; lateral: ficha (com os clubes),
	     contribuir e última edição.
	   ------------------------------------------------------------------ */

	// códigos das provas nas estatísticas declaradas
	var PROVAS_DECLARADAS = {
		'CN1+CN2': 'Campeonato',
		'TP+CP': 'Taça de Portugal',
		'TL+TFPF': 'Taça da Liga',
		UEFA: 'Provas europeias',
		ST: 'Supertaça',
		TC12: 'Outras provas nacionais',
		Total: 'Total'
	};
	var MESES_CURTOS = [ 'jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez' ];
	var MARCOS_JOGOS = [ 100, 200, 300, 400, 500, 600 ];
	var MARCOS_GOLOS = [ 50, 100, 150, 200, 250 ];
	var LUGARES_DE_DESTAQUE = 50; // só se mostra o lugar nas tabelas de sempre até este lugar

	// "2021-22" → "2021/22"
	function epocaBonita( e ) {
		return ( e || '' ).replace( '-', '/' );
	}

	// "2021-05-23" → "23 mai 2021"
	function dataCurta( d ) {
		var p = ( d || '' ).split( '-' );
		if ( p.length < 3 ) {
			return d || '';
		}
		return Number( p[ 2 ] ) + ' ' + MESES_CURTOS[ Number( p[ 1 ] ) - 1 ] + ' ' + p[ 0 ];
	}

	// "1.º", "2.º"…
	function ordinal( n ) {
		return n + '.º';
	}

	// ordinal por extenso até ao vigésimo ("Segundo", "Décimo terceiro"); daí em diante "21.º"
	var ORDINAIS_UNIDADES = [ '', 'primeiro', 'segundo', 'terceiro', 'quarto', 'quinto', 'sexto', 'sétimo', 'oitavo', 'nono' ];
	function ordinalExtenso( n ) {
		var texto = n < 10 ? ORDINAIS_UNIDADES[ n ] : n === 10 ? 'décimo' : n < 20 ? 'décimo ' + ORDINAIS_UNIDADES[ n - 10 ] : n === 20 ? 'vigésimo' : '';
		return texto ? texto.charAt( 0 ).toUpperCase() + texto.slice( 1 ) : n + '.º';
	}

	// resultado escrito com a equipa da casa primeiro: "SC Braga 2–0 Benfica"
	function placar( j ) {
		var braga = 'SC Braga';
		var casa = j.local !== 'Fora';
		var gb = j.gb === '' ? '?' : j.gb;
		var ga = j.ga === '' ? '?' : j.ga;
		return casa ? braga + ' ' + gb + '–' + ga + ' ' + j.adversario : j.adversario + ' ' + ga + '–' + gb + ' ' + braga;
	}

	function ligacaoPagina( pagina, texto ) {
		return el( 'a', { href: mw.util.getUrl( pagina ), text: texto || pagina } );
	}

	// cartão branco com rótulo vermelho e título (como os da Página Principal)
	function cartaoJogador( rotulo, titulo, extra ) {
		var cab = el( 'div', { class: 'rb-jog-cartao__cabecalho' }, [
			el( 'div', {}, [
				rotulo ? el( 'div', { class: 'rb-pp-rotulo', text: rotulo } ) : document.createTextNode( '' ),
				titulo ? el( 'h2', { class: 'rb-jog-cartao__titulo', text: titulo } ) : document.createTextNode( '' )
			] )
		] );
		if ( extra ) {
			cab.appendChild( extra );
		}
		return el( 'section', { class: 'rb-jog-cartao' }, [ cab ] );
	}

	// todos os dados do jogador que vêm das fichas de jogo e das estatísticas
	function dadosJogador( api, pagina ) {
		var nome = entreAspas( pagina );
		return $.when(
			cargo( api, {
				tables: 'Participacoes=P,Jogos=J',
				join_on: 'P._pageName=J._pageName',
				fields: 'J._pageName=pagina,J.data=data,J.epoca=epoca,J.competicao=competicao,J.fase=fase,J.adversario=adversario,J.local=local,J.golos_braga=gb,J.golos_adversario=ga,J.resultado=resultado,J.treinador=treinador,P.titular=titular',
				where: 'P.jogador=' + nome,
				order_by: 'J.data',
				limit: 5000
			} ),
			cargo( api, {
				tables: 'Golos',
				fields: '_pageName=pagina,COUNT(*)=n',
				where: 'jogador=' + nome + ' AND tipo<>"Autogolo"',
				group_by: '_pageName',
				limit: 5000
			} ),
			cargo( api, {
				tables: 'Cartoes',
				fields: '_pageName=pagina,cor',
				where: 'jogador=' + nome,
				limit: 5000
			} ),
			cargo( api, {
				tables: 'EstatisticasJogador',
				fields: 'epoca,competicao,jogos,golos,amarelos,vermelhos',
				where: '_pageName=' + nome,
				limit: 500
			} ),
			cargo( api, { tables: 'Jogos', fields: 'MAX(epoca)=epoca', limit: 1 } )
		).then( function ( jogos, golos, cartoes, estatisticas, ultima ) {
			var golosPorJogo = {};
			golos.forEach( function ( g ) {
				golosPorJogo[ g.pagina ] = Number( g.n ) || 0;
			} );
			var cartoesPorJogo = {};
			cartoes.forEach( function ( c ) {
				var k = cartoesPorJogo[ c.pagina ] = cartoesPorJogo[ c.pagina ] || { a: 0, v: 0 };
				k[ c.cor === 'Vermelho' ? 'v' : 'a' ]++;
			} );
			var total = 0;
			jogos.forEach( function ( j, i ) {
				j.n = i + 1;
				j.golos = golosPorJogo[ j.pagina ] || 0;
				j.cartoes = cartoesPorJogo[ j.pagina ] || { a: 0, v: 0 };
				total += j.golos;
				j.golosAcumulados = total;
			} );
			return {
				jogos: jogos,
				estatisticas: estatisticas,
				ultimaEpoca: ultima[ 0 ] && ultima[ 0 ].epoca
			};
		} );
	}

	// lugar do jogador nas tabelas de sempre (jogos e golos)
	function lugaresDeSempre( api, jogos, golos ) {
		function lugar( campo, valor ) {
			if ( !valor ) {
				return $.Deferred().resolve( null ).promise();
			}
			return cargo( api, { tables: 'Jogadores', fields: 'COUNT(*)=n', where: campo + '>' + Number( valor ) } )
				.then( function ( r ) {
					return r[ 0 ] ? Number( r[ 0 ].n ) + 1 : null;
				} );
		}
		return $.when( lugar( 'jogos', jogos ), lugar( 'golos', golos ) );
	}

	// "Taça da Liga 2019-20, Taça de Portugal 2020-21" → [{ prova, epoca }]
	function lerTitulos( texto ) {
		return ( texto || '' ).split( ',' ).map( function ( t ) {
			t = t.trim();
			var m = t.match( /^(.*?)\s+(\d{4}-\d{2})$/ );
			return m ? { prova: m[ 1 ], epoca: m[ 2 ] } : { prova: t, epoca: '' };
		} ).filter( function ( t ) {
			return t.prova;
		} );
	}

	// marcos da carreira, por ordem de data: estreia, primeiro golo, jogos e golos redondos, títulos e último jogo
	function marcosCarreira( dados, titulos, saiu ) {
		var jogos = dados.jogos;
		var marcos = [];
		if ( !jogos.length ) {
			return marcos;
		}
		var primeiro = jogos[ 0 ];
		marcos.push( { data: primeiro.data, titulo: 'Estreia pelo SC Braga', jogo: primeiro, cheio: false } );
		var golo = jogos.filter( function ( j ) {
			return j.golos > 0;
		} )[ 0 ];
		if ( golo ) {
			marcos.push( { data: golo.data, titulo: 'Primeiro golo pelo clube', jogo: golo, cheio: false } );
		}
		MARCOS_JOGOS.forEach( function ( n ) {
			if ( jogos[ n - 1 ] ) {
				marcos.push( { data: jogos[ n - 1 ].data, titulo: ordinal( n ) + ' jogo pelo SC Braga', jogo: jogos[ n - 1 ], cheio: false } );
			}
		} );
		MARCOS_GOLOS.forEach( function ( n ) {
			var j = jogos.filter( function ( x ) {
				return x.golos && x.golosAcumulados >= n && x.golosAcumulados - x.golos < n;
			} )[ 0 ];
			if ( j ) {
				marcos.push( { data: j.data, titulo: ordinal( n ) + ' golo pelo SC Braga', jogo: j, cheio: false } );
			}
		} );
		titulos.forEach( function ( t ) {
			// a final dessa prova, nessa época, em que o jogador participou
			var final = jogos.filter( function ( j ) {
				return j.epoca === t.epoca && /^Final/.test( j.fase ) && j.competicao.indexOf( t.prova ) === 0;
			} ).pop();
			marcos.push( {
				data: final ? final.data : ( t.epoca ? String( Number( t.epoca.slice( 0, 4 ) ) + 1 ) + '-06-30' : '' ),
				ano: final ? '' : ( t.epoca ? epocaBonita( t.epoca ) : '' ),
				titulo: t.prova,
				texto: 'Título conquistado' + ( t.epoca ? ' em ' + epocaBonita( t.epoca ) : '' ),
				jogo: final,
				cheio: true
			} );
		} );
		if ( saiu && jogos.length > 1 ) {
			var ultimo = jogos[ jogos.length - 1 ];
			marcos.push( { data: ultimo.data, titulo: 'Último jogo pelo SC Braga', jogo: ultimo, cheio: false } );
		}
		return marcos.sort( function ( a, b ) {
			return ( a.data || '' ) < ( b.data || '' ) ? -1 : 1;
		} );
	}

	// jogos marcantes: finais ganhas, depois os jogos com mais golos do jogador
	function jogosMarcantes( jogos ) {
		var finais = jogos.filter( function ( j ) {
			return /^Final/.test( j.fase ) && j.resultado === 'Vitória';
		} ).reverse();
		var golos = jogos.filter( function ( j ) {
			return j.golos >= 2;
		} ).sort( function ( a, b ) {
			return b.golos - a.golos || ( a.data < b.data ? 1 : -1 );
		} );
		var lista = [];
		finais.concat( golos ).forEach( function ( j ) {
			if ( lista.length < 3 && lista.indexOf( j ) < 0 ) {
				lista.push( j );
			}
		} );
		// sem finais nem bis: estreia, primeiro golo e jogo mais recente
		if ( !lista.length && jogos.length ) {
			[ jogos[ 0 ], jogos.filter( function ( j ) {
				return j.golos;
			} )[ 0 ], jogos[ jogos.length - 1 ] ].forEach( function ( j ) {
				if ( j && lista.indexOf( j ) < 0 ) {
					lista.push( j );
				}
			} );
		}
		return lista;
	}

	function textoGolos( n ) {
		return n === 1 ? '1 golo' : n + ' golos';
	}

	function textoJogos( n ) {
		return n === 1 ? '1 jogo' : n + ' jogos';
	}

	function urlFormulario( formulario ) {
		return mw.util.getUrl( 'Special:FormEdit/' + formulario + '/' + mw.config.get( 'wgPageName' ) );
	}

	function botaoEditar( formulario ) {
		return el( 'a', {
			class: 'rb-jog-separadores__editar',
			href: urlFormulario( formulario ),
			text: 'Editar página'
		} );
	}

	// ---- Resumo ----

	function cartaoBiografia( bio, nome ) {
		var cartao = cartaoJogador( 'Biografia', 'A história de ' + nome );
		cartao.classList.add( 'rb-jog-bio' );
		if ( bio.childNodes.length ) {
			cartao.appendChild( bio );
		} else {
			cartao.appendChild( el( 'p', { class: 'rb-jog-vazio' }, [
				document.createTextNode( 'Ainda ninguém escreveu a biografia de ' + nome + '. ' ),
				el( 'a', { href: urlFormulario( 'Jogador' ), text: 'Escrever a biografia' } )
			] ) );
		}
		return cartao;
	}

	function cartaoMarcas( lugarJogos, lugarGolos, melhor ) {
		var itens = [];
		if ( lugarJogos && lugarJogos <= LUGARES_DE_DESTAQUE ) {
			itens.push( { ico: 'calendario', titulo: lugarJogos === 1 ? 'Jogador com mais jogos' : ordinalExtenso( lugarJogos ) + ' jogador com mais jogos', texto: 'Entre todos os jogadores da história do SC Braga.' } );
		}
		if ( lugarGolos && lugarGolos <= LUGARES_DE_DESTAQUE ) {
			itens.push( { ico: 'futebol', titulo: lugarGolos === 1 ? 'Melhor marcador' : ordinalExtenso( lugarGolos ) + ' melhor marcador', texto: 'Entre todos os jogadores da história do SC Braga.' } );
		}
		if ( melhor && melhor.golos ) {
			itens.push( { ico: 'estrela', titulo: 'Melhor época: ' + textoGolos( melhor.golos ), texto: 'Em ' + epocaBonita( melhor.epoca ) + ', em todas as provas.' } );
		}
		if ( !itens.length ) {
			return null;
		}
		var cartao = cartaoJogador( 'Recordes', 'Marcas na história do clube' );
		cartao.classList.add( 'rb-jog-marcas' );
		var lista = el( 'ul', { class: 'rb-jog-marcas__lista' } );
		itens.forEach( function ( i ) {
			lista.appendChild( el( 'li', { class: 'rb-jog-marca' }, [
				el( 'span', { class: 'rb-jog-marca__titulo' }, [
					el( 'span', { class: 'rb-ico rb-ico--' + i.ico, 'aria-hidden': 'true' } ),
					el( 'b', { text: i.titulo } )
				] ),
				el( 'span', { text: i.texto } )
			] ) );
		} );
		cartao.appendChild( lista );
		return cartao;
	}

	function cartaoMomentos( marcos ) {
		if ( !marcos.length ) {
			return null;
		}
		var cartao = cartaoJogador( 'Percurso', 'Momentos da carreira' );
		var lista = el( 'ol', { class: 'rb-jog-momentos' } );
		marcos.forEach( function ( m ) {
			var texto = m.texto || ( m.jogo ? placar( m.jogo ) + ' · ' + m.jogo.competicao : '' );
			lista.appendChild( el( 'li', { class: m.cheio ? 'rb-jog-momento rb-jog-momento--titulo' : 'rb-jog-momento' }, [
				el( 'span', { class: 'rb-jog-momento__ano', text: m.ano || ( m.data || '' ).slice( 0, 4 ) } ),
				el( 'span', { class: 'rb-jog-momento__ponto', 'aria-hidden': 'true' } ),
				el( 'span', { class: 'rb-jog-momento__texto' }, [
					m.jogo ? ligacaoPagina( m.jogo.pagina, m.titulo ) : el( 'b', { text: m.titulo } ),
					el( 'small', { text: texto } )
				] )
			] ) );
		} );
		cartao.appendChild( lista );
		return cartao;
	}

	function cartaoJogosMarcantes( jogos, abrirCarreira ) {
		if ( !jogos.length ) {
			return null;
		}
		var ver = el( 'a', { href: '#carreira', text: 'Ver a carreira toda' } );
		ver.addEventListener( 'click', function ( e ) {
			e.preventDefault();
			abrirCarreira();
		} );
		var cartao = el( 'section', { class: 'rb-jog-jogos' }, [
			el( 'div', { class: 'rb-jog-jogos__cabecalho' }, [
				el( 'div', {}, [
					el( 'div', { class: 'rb-pp-rotulo', text: 'Jogos marcantes' } ),
					el( 'h2', { class: 'rb-jog-cartao__titulo', text: 'Onde fez a diferença' } )
				] ),
				el( 'span', { class: 'rb-pp-link' }, [ ver ] )
			] )
		] );
		var grelha = el( 'div', { class: 'rb-jog-jogos__grelha' } );
		jogos.forEach( function ( j ) {
			var detalhe = [ dataCurta( j.data ) ];
			if ( j.golos ) {
				detalhe.push( textoGolos( j.golos ) );
			}
			grelha.appendChild( el( 'a', { class: 'rb-jog-jogo', href: mw.util.getUrl( j.pagina ) }, [
				el( 'span', { class: 'rb-jog-jogo__prova', text: j.competicao + ( j.fase ? ' · ' + j.fase : '' ) } ),
				el( 'b', { text: placar( j ) } ),
				el( 'span', { class: 'rb-jog-jogo__data', text: detalhe.join( ' · ' ) } )
			] ) );
		} );
		cartao.appendChild( grelha );
		return cartao;
	}

	// ---- Carreira ----

	function tabela( cabecalho, linhas, classe ) {
		var t = el( 'table', { class: 'rb-jog-tabela' + ( classe ? ' ' + classe : '' ) } );
		t.appendChild( el( 'thead', {}, [ el( 'tr', {}, cabecalho.map( function ( c ) {
			return el( 'th', { text: c } );
		} ) ) ] ) );
		var corpo = el( 'tbody' );
		linhas.forEach( function ( l ) {
			corpo.appendChild( l );
		} );
		t.appendChild( corpo );
		return el( 'div', { class: 'rb-jog-tabela-caixa' }, [ t ] );
	}

	function linha( celulas, classe ) {
		return el( 'tr', classe ? { class: classe } : {}, celulas.map( function ( c ) {
			return c instanceof Node ? el( 'td', {}, [ c ] ) : el( 'td', { text: c === undefined || c === null || c === '' ? '—' : String( c ) } );
		} ) );
	}

	// por época: estatísticas declaradas; sem elas, contas feitas a partir das fichas de jogo
	function vistaPorEpoca( dados ) {
		var declaradas = dados.estatisticas.filter( function ( e ) {
			return e.epoca;
		} );
		var porEpoca = {};
		var ordem = [];
		function juntar( epoca, prova, jogos, golos, am, vm ) {
			if ( !porEpoca[ epoca ] ) {
				porEpoca[ epoca ] = { total: null, provas: [] };
				ordem.push( epoca );
			}
			var r = { prova: prova, jogos: jogos, golos: golos, am: am, vm: vm };
			if ( prova === 'Total' ) {
				porEpoca[ epoca ].total = r;
			} else {
				porEpoca[ epoca ].provas.push( r );
			}
		}
		if ( declaradas.length ) {
			declaradas.forEach( function ( e ) {
				juntar( e.epoca, PROVAS_DECLARADAS[ e.competicao ] || e.competicao, e.jogos, e.golos, e.amarelos, e.vermelhos );
			} );
		} else {
			dados.jogos.forEach( function ( j ) {
				var ep = porEpoca[ j.epoca ];
				if ( !ep ) {
					juntar( j.epoca, 'Total', 0, 0, 0, 0 );
					ep = porEpoca[ j.epoca ];
				}
				var p = ep.provas.filter( function ( x ) {
					return x.prova === j.competicao;
				} )[ 0 ];
				if ( !p ) {
					p = { prova: j.competicao, jogos: 0, golos: 0, am: 0, vm: 0 };
					ep.provas.push( p );
				}
				[ p, ep.total ].forEach( function ( r ) {
					r.jogos++;
					r.golos += j.golos;
					r.am += j.cartoes.a;
					r.vm += j.cartoes.v;
				} );
			} );
		}
		// cartões: quando a fonte não os declara, contam-se nas fichas de jogo (totais de cada época)
		var cartoes = {};
		dados.jogos.forEach( function ( j ) {
			var c = cartoes[ j.epoca ] = cartoes[ j.epoca ] || { am: 0, vm: 0 };
			c.am += j.cartoes.a;
			c.vm += j.cartoes.v;
		} );
		ordem.forEach( function ( epoca ) {
			var tot = porEpoca[ epoca ].total;
			if ( tot && ( tot.am === '' || tot.am === undefined ) && cartoes[ epoca ] ) {
				tot.am = cartoes[ epoca ].am;
				tot.vm = cartoes[ epoca ].vm;
			}
		} );
		ordem.sort().reverse();
		var linhas = [];
		var somas = { jogos: 0, golos: 0 };
		ordem.forEach( function ( epoca, i ) {
			var ep = porEpoca[ epoca ];
			var tot = ep.total || ep.provas[ 0 ];
			somas.jogos += Number( tot.jogos ) || 0;
			somas.golos += Number( tot.golos ) || 0;
			var provas = ep.provas.filter( function ( p ) {
				return ep.total && p !== ep.total;
			} );
			var ligacao = ligacaoPagina( 'Época ' + epoca, epocaBonita( epoca ) );
			var principal = linha( [ ligacao, provas.length ? provas.length + ( provas.length === 1 ? ' prova' : ' provas' ) : tot.prova, tot.jogos, tot.golos, tot.am, tot.vm ], 'rb-jog-tabela__epoca' );
			linhas.push( principal );
			var filhas = provas.map( function ( p ) {
				var l = linha( [ document.createTextNode( '' ), p.prova, p.jogos, p.golos, p.am, p.vm ], 'rb-jog-tabela__prova' );
				l.hidden = i > 0; // só a época mais recente aparece aberta
				return l;
			} );
			if ( filhas.length ) {
				principal.classList.add( 'rb-jog-tabela__abrivel' );
				principal.setAttribute( 'aria-expanded', i > 0 ? 'false' : 'true' );
				principal.addEventListener( 'click', function ( e ) {
					if ( e.target.closest( 'a' ) ) {
						return;
					}
					var abrir = principal.getAttribute( 'aria-expanded' ) !== 'true';
					principal.setAttribute( 'aria-expanded', abrir ? 'true' : 'false' );
					filhas.forEach( function ( f ) {
						f.hidden = !abrir;
					} );
				} );
			}
			linhas = linhas.concat( filhas );
		} );
		var carreira = dados.estatisticas.filter( function ( e ) {
			return !e.epoca && e.competicao === 'Total';
		} )[ 0 ];
		var somaCartoes = Object.keys( cartoes ).reduce( function ( s, k ) {
			return { am: s.am + cartoes[ k ].am, vm: s.vm + cartoes[ k ].vm };
		}, { am: 0, vm: 0 } );
		linhas.push( linha( [ 'No SC Braga', ordem.length + ( ordem.length === 1 ? ' época' : ' épocas' ),
			carreira ? carreira.jogos : somas.jogos, carreira ? carreira.golos : somas.golos,
			dados.jogos.length ? somaCartoes.am : '', dados.jogos.length ? somaCartoes.vm : '' ], 'rb-jog-tabela__total' ) );
		return tabela( [ 'Época', 'Prova', 'Jogos', 'Golos', 'Amarelos', 'Vermelhos' ], linhas );
	}

	// por prova: totais da carreira declarados; sem eles, contas das fichas de jogo
	function vistaPorProva( dados ) {
		var linhas = [];
		var declaradas = dados.estatisticas.filter( function ( e ) {
			return !e.epoca;
		} );
        var temProvas = declaradas.some( function ( e ) {
			return e.competicao !== 'Total';
		} );
		if ( !temProvas ) {
			var somaProvas = {};
			dados.estatisticas.forEach( function ( e ) {
				if ( e.epoca && e.competicao !== 'Total' ) {
					var s = somaProvas[ e.competicao ] = somaProvas[ e.competicao ] || { competicao: e.competicao, jogos: 0, golos: 0 };
					s.jogos += Number( e.jogos ) || 0;
					s.golos += Number( e.golos ) || 0;
				}
			} );
			declaradas = declaradas.concat( Object.keys( somaProvas ).map( function ( k ) {
				return somaProvas[ k ];
			} ) );
		}
		var total = null;
		if ( declaradas.length ) {
			declaradas.forEach( function ( e ) {
				if ( e.competicao === 'Total' ) {
					total = e;
				} else if ( Number( e.jogos ) ) {
					linhas.push( linha( [ PROVAS_DECLARADAS[ e.competicao ] || e.competicao, e.jogos, e.golos,
						Number( e.jogos ) ? ( Number( e.golos ) / Number( e.jogos ) ).toFixed( 2 ).replace( '.', ',' ) : '' ] ) );
				}
			} );
		} else {
			var provas = {};
			dados.jogos.forEach( function ( j ) {
				var p = provas[ j.competicao ] = provas[ j.competicao ] || { jogos: 0, golos: 0 };
				p.jogos++;
				p.golos += j.golos;
			} );
			Object.keys( provas ).sort( function ( a, b ) {
				return provas[ b ].jogos - provas[ a ].jogos;
			} ).forEach( function ( k ) {
				linhas.push( linha( [ k, provas[ k ].jogos, provas[ k ].golos, ( provas[ k ].golos / provas[ k ].jogos ).toFixed( 2 ).replace( '.', ',' ) ] ) );
			} );
		}
		var tj = total ? total.jogos : dados.jogos.length;
		var tg = total ? total.golos : dados.jogos.reduce( function ( s, j ) {
			return s + j.golos;
		}, 0 );
		linhas.push( linha( [ 'Total', tj, tg, Number( tj ) ? ( Number( tg ) / Number( tj ) ).toFixed( 2 ).replace( '.', ',' ) : '' ], 'rb-jog-tabela__total' ) );
		return tabela( [ 'Prova', 'Jogos', 'Golos', 'Golos/jogo' ], linhas );
	}

	// por treinador: sempre a partir das fichas de jogo
	function vistaPorTreinador( dados ) {
		var treinadores = {};
		var ordem = [];
		dados.jogos.forEach( function ( j ) {
			var nome = j.treinador || 'Sem registo';
			var t = treinadores[ nome ];
			if ( !t ) {
				t = treinadores[ nome ] = { jogos: 0, golos: 0, titular: 0, de: j.epoca, ate: j.epoca };
				ordem.push( nome );
			}
			t.jogos++;
			t.golos += j.golos;
			t.titular += j.titular === 'Sim' ? 1 : 0;
			t.ate = j.epoca;
		} );
		var linhas = ordem.map( function ( nome ) {
			var t = treinadores[ nome ];
			var epocas = t.de === t.ate ? epocaBonita( t.de ) : epocaBonita( t.de ) + ' a ' + epocaBonita( t.ate );
			return linha( [ nome === 'Sem registo' ? nome : ligacaoPagina( nome ), epocas, t.jogos, t.titular, t.golos ] );
		} );
		return tabela( [ 'Treinador', 'Épocas', 'Jogos', 'Titular', 'Golos' ], linhas );
	}

	function cartaoDesempenho( dados ) {
		var vistas = [
			{ chave: 'epoca', texto: 'Por época', criar: vistaPorEpoca },
			{ chave: 'prova', texto: 'Por prova', criar: vistaPorProva },
			{ chave: 'treinador', texto: 'Por treinador', criar: vistaPorTreinador }
		];
		var filtros = el( 'div', { class: 'rb-jog-filtros', role: 'tablist' } );
		var cartao = cartaoJogador( 'Estatísticas', 'Desempenho no SC Braga', filtros );
		var conteudo = el( 'div', { class: 'rb-jog-desempenho' } );
		var nota = el( 'p', { class: 'rb-jog-nota' } );
		function mostrar( v ) {
			filtros.querySelectorAll( 'button' ).forEach( function ( b ) {
				b.setAttribute( 'aria-selected', b.dataset.vista === v.chave ? 'true' : 'false' );
			} );
			conteudo.innerHTML = '';
			conteudo.appendChild( v.criar( dados ) );
			nota.textContent = v.chave === 'treinador' || !dados.estatisticas.length ?
				'Contas feitas a partir das fichas de jogo do wiki.' :
				'Estatísticas declaradas na fonte; podem não coincidir com a soma das fichas de jogo.';
		}
		vistas.forEach( function ( v ) {
			var b = el( 'button', { type: 'button', class: 'rb-filtro', role: 'tab', 'data-vista': v.chave, text: v.texto } );
			b.addEventListener( 'click', function () {
				mostrar( v );
			} );
			filtros.appendChild( b );
		} );
		cartao.appendChild( conteudo );
		cartao.appendChild( nota );
		mostrar( vistas[ 0 ] );
		return cartao;
	}

	function cartaoMarcos( marcos ) {
		if ( !marcos.length ) {
			return null;
		}
		var cartao = cartaoJogador( 'Percurso', 'Marcos' );
		cartao.appendChild( tabela( [ 'Data', 'Marco', 'Jogo / contexto' ], marcos.map( function ( m ) {
			return linha( [
				m.ano || dataCurta( m.data ),
				el( 'b', { text: m.titulo } ),
				m.jogo ? ligacaoPagina( m.jogo.pagina, placar( m.jogo ) ) : ( m.texto || '' )
			] );
		} ), 'rb-jog-tabela--marcos' ) );
		return cartao;
	}

	// ---- Galeria ----

	// vista ampliada de uma fotografia (fecha com clique, Esc ou as setas mudam de foto)
	function abrirAmpliada( fotos, indice ) {
		var atual = indice;
		var img = el( 'img', { alt: '' } );
		var fundo = el( 'div', { class: 'rb-ampliada', role: 'dialog', 'aria-label': 'Fotografia ampliada' }, [ img ] );
		function mostrar() {
			img.src = fotos[ atual ].url;
		}
		function fechar() {
			fundo.remove();
			document.removeEventListener( 'keydown', teclas );
		}
		function teclas( e ) {
			if ( e.key === 'Escape' ) {
				fechar();
			} else if ( e.key === 'ArrowRight' || e.key === 'ArrowLeft' ) {
				atual = ( atual + ( e.key === 'ArrowRight' ? 1 : -1 ) + fotos.length ) % fotos.length;
				mostrar();
			}
		}
		fundo.addEventListener( 'click', fechar );
		document.addEventListener( 'keydown', teclas );
		mostrar();
		document.body.appendChild( fundo );
	}

	// fotografias: a da ficha primeiro, depois as que têm o nome do jogador
	function criarGaleria( api, painel, nome, fotoFicha ) {
		var info = { prop: 'imageinfo', iiprop: 'url', iiurlwidth: 800, formatversion: 2 };
		function lista( r ) {
			return ( r.query && r.query.pages || [] ).filter( function ( p ) {
				return p.imageinfo && /\.(jpe?g|png|webp|gif)$/i.test( p.title );
			} );
		}
		return $.when(
			fotoFicha ? api.get( $.extend( { action: 'query', titles: 'File:' + fotoFicha }, info ) ).then( lista, function () {
				return [];
			} ) : [],
			api.get( $.extend( { action: 'query', generator: 'search', gsrsearch: '"' + nome + '"', gsrnamespace: 6, gsrlimit: 50 }, info ) ).then( lista, function () {
				return [];
			} ),
			// Inclui os ficheiros cuja descrição aponta para a página do jogador.
			api.get( $.extend( { action: 'query', generator: 'backlinks', gbltitle: mw.config.get( 'wgPageName' ), gblnamespace: 6, gblredirect: 1, gbllimit: 50 }, info ) ).then( lista, function () {
				return [];
			} )
		).then( function ( daFicha, encontradas, ligadas ) {
			var vistos = {};
			return daFicha.concat( encontradas, ligadas ).filter( function ( p ) {
				var novo = !vistos[ p.title ];
				vistos[ p.title ] = true;
				return novo;
			} );
		} ).then( function ( ficheiros ) {
			if ( !ficheiros.length ) {
				painel.appendChild( el( 'p', { class: 'rb-jog-vazio' }, [
					document.createTextNode( 'Ainda não há fotografias de ' + nome + '. ' ),
					el( 'a', { href: urlEnvioMaterial(), text: 'Enviar fotografias' } )
				] ) );
				return;
			}
			var fotos = ficheiros.map( function ( f ) {
				return { url: f.imageinfo[ 0 ].url, miniatura: f.imageinfo[ 0 ].thumburl || f.imageinfo[ 0 ].url };
			} );
			var grelha = el( 'div', { class: 'rb-jog-galeria' } );
			fotos.forEach( function ( f, i ) {
				var botao = el( 'button', { type: 'button', class: 'rb-jog-galeria__item', 'aria-label': 'Ampliar fotografia ' + ( i + 1 ) }, [
					el( 'img', { src: f.miniatura, alt: '', loading: 'lazy' } )
				] );
				botao.addEventListener( 'click', function () {
					abrirAmpliada( fotos, i );
				} );
				grelha.appendChild( botao );
			} );
			painel.appendChild( grelha );
		} );
	}

	// ---- Lateral ----

	// títulos no topo, à direita: cápsula escura com a taça e o nome (e, se pedido, os anos por baixo)
	function titulosNoTopo( api, titulos, comAnos ) {
		var grupos = {};
		var ordem = [];
		titulos.forEach( function ( t ) {
			if ( !grupos[ t.prova ] ) {
				grupos[ t.prova ] = [];
				ordem.push( t.prova );
			}
			if ( t.epoca ) {
				grupos[ t.prova ].push( t.epoca );
			}
		} );
		// da conquista mais recente para a mais antiga
		var ultima = function ( p ) {
			return grupos[ p ].slice().sort().pop() || '';
		};
		ordem.sort( function ( a, b ) {
			return ultima( b ).localeCompare( ultima( a ) ) || grupos[ b ].length - grupos[ a ].length;
		} );
		var caixa = el( 'div', { class: 'rb-topo-titulos', 'aria-label': 'Títulos' } );
		ordem.forEach( function ( p ) {
			var anos = grupos[ p ].slice().sort().reverse();
			var n = Math.max( anos.length, 1 );
			var taca = el( 'span', { class: 'rb-topo-titulo__taca', 'aria-hidden': 'true' } );
			taca.innerHTML = desenhoTrofeu( p ).innerHTML;
			var texto = el( 'span', { class: 'rb-topo-titulo__texto' }, [
				el( 'b', {}, [ document.createTextNode( p ), n > 1 ? el( 'small', { text: '×' + n } ) : document.createTextNode( '' ) ] )
			] );
			if ( comAnos && anos.length ) {
				texto.appendChild( el( 'span', { class: 'rb-topo-titulo__anos' }, anos.map( function ( e ) {
					return ligacaoPagina( 'Época ' + e, String( Number( e.slice( 0, 4 ) ) + 1 ) );
				} ) ) );
			}
			caixa.appendChild( el( 'div', { class: 'rb-topo-titulo' + ( comAnos ? ' rb-topo-titulo--anos' : '' ) }, [ taca, texto ] ) );
			// fotografia da taça, se existir no wiki ("Troféu <prova>.png")
			api.get( { action: 'query', titles: 'File:Troféu ' + p + '.png', prop: 'imageinfo', iiprop: 'url', formatversion: 2 } ).then( function ( r ) {
				var pg = r.query && r.query.pages && r.query.pages[ 0 ];
				if ( pg && pg.imageinfo && pg.imageinfo[ 0 ] ) {
					taca.innerHTML = '';
					taca.appendChild( el( 'img', { src: pg.imageinfo[ 0 ].url, alt: '' } ) );
				}
			} );
		} );
		return caixa;
	}

	// clubes do jogador, como linhas no fim da ficha
	function linhasClubes( ficha, clubes, proveniencia, intervalo ) {
		var lista = clubes.length ? clubes : ( proveniencia ? [ proveniencia, 'SC Braga' ] : [] );
		if ( !lista.length ) {
			return;
		}
		ficha.appendChild( el( 'div', { class: 'rb-pp-rotulo rb-jog-ficha__subtitulo', text: 'Clubes' } ) );
		lista.forEach( function ( c ) {
			var braga = /SC Braga/.test( c );
			ficha.appendChild( el( 'div', { class: 'rb-jog-clube' + ( braga ? ' rb-jog-clube--braga' : '' ) }, [
				el( 'span', { text: c } ),
				el( 'span', { text: braga ? intervalo : '' } )
			] ) );
		} );
	}

	function urlEnvioMaterial() {
		var pagina = mw.config.get( 'wgPageName' ).replace( /_/g, ' ' );
		return mw.util.getUrl( 'Special:Upload', {
			wpUploadDescription: 'Material sobre [[' + pagina + ']].'
		} );
	}

	// cartão escuro "Preserve o nosso legado"
	function cartaoContribuir( pergunta ) {
		return el( 'div', { class: 'rb-jog-cartao rb-jog-contribuir' }, [
			el( 'div', { class: 'rb-pp-rotulo', text: 'Preserve o nosso legado' } ),
			el( 'b', { class: 'rb-jog-contribuir__titulo', text: pergunta } ),
			el( 'p', { text: 'Ajude a completar a história do clube. Cada contributo conta.' } ),
			el( 'span', { class: 'rb-pp-botao' }, [ el( 'a', { href: urlEnvioMaterial(), text: 'Contribuir com material' } ) ] )
		] );
	}

	function cartaoUltimaEdicao( api, ligacaoHistorico ) {
		var caixa = el( 'div', { class: 'rb-jog-cartao rb-jog-edicao', hidden: 'hidden' } );
		api.get( {
			action: 'query',
			titles: mw.config.get( 'wgPageName' ),
			prop: 'revisions|contributors',
			rvprop: 'timestamp|user',
			rvlimit: 1,
			pclimit: 'max',
			formatversion: 2
		} ).then( function ( r ) {
			var p = r.query && r.query.pages && r.query.pages[ 0 ];
			var rev = p && p.revisions && p.revisions[ 0 ];
			if ( !rev ) {
				return;
			}
			var dias = Math.floor( ( Date.now() - new Date( rev.timestamp ).getTime() ) / 86400000 );
			var quando = dias <= 0 ? 'Hoje' : dias === 1 ? 'Ontem' : 'Há ' + dias + ' dias';
			var n = ( p.contributors || [] ).length + ( p.anoncontributors || 0 );
			caixa.appendChild( el( 'div', { class: 'rb-pp-rotulo', text: 'Última edição' } ) );
			caixa.appendChild( el( 'p', {}, [
				document.createTextNode( quando + ' por ' ),
				ligacaoPagina( 'User:' + rev.user, rev.user ),
				document.createTextNode( n ? ' · ' + n + ( n === 1 ? ' contribuidor' : ' contribuidores' ) : '' )
			] ) );
			if ( ligacaoHistorico ) {
				caixa.appendChild( el( 'span', { class: 'rb-pp-link' }, [ ligacaoHistorico ] ) );
			}
			caixa.hidden = false;
		} );
		return caixa;
	}

	// ---- Histórico ----
	// as edições da página, seguidas, cada uma com a sua data
	var EDICOES_POR_VEZ = 30;
	var MESES_CURTOS_HIST = [ 'jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez' ];

	function criarHistoricoPagina( api, painel, pagina ) {
		var lista = el( 'ul', { class: 'rb-jog-hist' } );
		var mais = el( 'button', { type: 'button', class: 'rb-filtro rb-figuras-mais', text: 'Ver edições mais antigas', hidden: 'hidden' } );
		var seccao = cartaoJogador( '', 'Edições desta página' );
		seccao.appendChild( lista );
		seccao.appendChild( mais );
		painel.appendChild( seccao );
		var continuar = null;

		function acrescentar( e ) {
			var data = new Date( e.timestamp );
			var quando = data.getDate() + ' ' + MESES_CURTOS_HIST[ data.getMonth() ] + ' ' + data.getFullYear() + ', ' +
				String( data.getHours() ).padStart( 2, '0' ) + ':' + String( data.getMinutes() ).padStart( 2, '0' );
			var acoes = el( 'span', { class: 'rb-hist__acoes' }, [
				el( 'a', { href: mw.util.getUrl( pagina, { oldid: e.revid } ), text: 'Ver versão' } )
			] );
			if ( e.parentid ) {
				acoes.appendChild( el( 'a', { href: mw.util.getUrl( pagina, { diff: 'prev', oldid: e.revid } ), text: 'Alterações' } ) );
			}
			var variacao = e.variacao;
			lista.appendChild( el( 'li', {}, [
				el( 'span', { class: 'rb-hist__avatar', 'aria-hidden': 'true', text: ( e.user || '?' ).charAt( 0 ).toUpperCase() } ),
				el( 'span', { class: 'rb-hist__texto' }, [
					el( 'span', { class: 'rb-hist__cabeca' }, [
						ligacaoPagina( 'User:' + e.user, e.user ),
						el( 'span', { class: 'rb-hist__hora', text: quando } )
					] ),
					el( 'span', { class: 'rb-hist__resumo' + ( e.comment ? '' : ' rb-hist__resumo--vazio' ), text: e.comment || 'Sem resumo da edição' } )
				] ),
				el( 'span', {
					class: 'rb-hist__tamanho' + ( variacao > 0 ? ' rb-hist__tamanho--mais' : variacao < 0 ? ' rb-hist__tamanho--menos' : '' ),
					title: 'Variação do tamanho da página (bytes)',
					text: variacao === null ? '' : ( variacao > 0 ? '+' : '' ) + variacao.toLocaleString( 'pt-PT' )
				} ),
				acoes
			] ) );
		}

		function carregar() {
			// pede-se mais uma edição para saber a variação de tamanho da última da lista
			var pedido = {
				action: 'query', titles: pagina, prop: 'revisions', formatversion: 2,
				rvprop: 'ids|timestamp|user|comment|size', rvlimit: EDICOES_POR_VEZ + 1
			};
			if ( continuar ) {
				pedido.rvstartid = continuar;
			}
			mais.disabled = true;
			return api.get( pedido ).then( function ( r ) {
				var p = r.query && r.query.pages && r.query.pages[ 0 ];
				var revs = ( p && p.revisions ) || [];
				revs.slice( 0, EDICOES_POR_VEZ ).forEach( function ( e, i ) {
					var anterior = revs[ i + 1 ];
					e.variacao = anterior ? e.size - anterior.size : ( e.parentid ? null : e.size );
					acrescentar( e );
				} );
				continuar = revs.length > EDICOES_POR_VEZ ? revs[ EDICOES_POR_VEZ ].revid : null;
				mais.disabled = false;
				mais.hidden = !continuar;
			} );
		}
		mais.addEventListener( 'click', carregar );
		return carregar();
	}

	// ---- montagem ----

	function criarPaginaJogador( api ) {
		var raiz = document.querySelector( '.rb-jog' );
		if ( !raiz ) {
			return Promise.resolve();
		}
		var pagina = mw.config.get( 'wgTitle' );
		var nome = raiz.dataset.nome || pagina;

		// nome com o apelido em itálico: "Ricardo *Horta*"
		var nomeEl = raiz.querySelector( '.rb-jog-hero__nome' );
		var partes = nome.split( ' ' );
		nomeEl.textContent = '';
		if ( partes.length > 1 ) {
			nomeEl.appendChild( document.createTextNode( partes.slice( 0, -1 ).join( ' ' ) + ' ' ) );
			nomeEl.appendChild( el( 'em', { text: partes[ partes.length - 1 ] } ) );
		} else {
			nomeEl.textContent = nome;
		}

		// o texto da página: as linhas automáticas viram dados, o resto é a biografia
		var saida = raiz.parentNode;
		var bio = el( 'div', { class: 'rb-jog-bio__texto' } );
		var nomeCompleto = '';
		var proveniencia = '';
		var irmaos = [];
		// a tabela "Estatísticas declaradas" (com o título e a nota) sai: os mesmos números estão na Carreira
		var estatisticas = saida.querySelector( 'table.estatisticas-rb' );
		if ( estatisticas ) {
			var inicio = estatisticas;
			while ( inicio.previousElementSibling && inicio.previousElementSibling !== raiz && !inicio.matches( '.mw-heading, h2, h3, h4' ) ) {
				inicio = inicio.previousElementSibling;
			}
			if ( inicio.matches( '.mw-heading, h2, h3, h4' ) ) {
				while ( inicio !== estatisticas ) {
					var seguinte = inicio.nextElementSibling;
					inicio.remove();
					inicio = seguinte;
				}
			}
			estatisticas.remove();
		}
		for ( var n = raiz.nextSibling; n; n = n.nextSibling ) {
			irmaos.push( n );
		}
		var comoTreinador = false;
		irmaos.forEach( function ( no ) {
			if ( no.nodeType !== 1 ) {
				return;
			}
			var texto = no.textContent.trim();
			var m;
			if ( no.matches( 'table.infobox-treinador' ) || no.querySelector( 'table.infobox-treinador' ) ) {
				comoTreinador = true;
				no.remove();
				return;
			}
			if ( no.matches( '.mw-heading, h2, h3' ) && /^Como treinador/.test( texto ) ) {
				no.remove();
				return;
			}
			if ( ( m = texto.match( /^Nome completo na fonte:\s*(.+?)\.?$/ ) ) ) {
				nomeCompleto = m[ 1 ];
				no.remove();
			} else if ( ( m = texto.match( /^Primeira proveniência registada:\s*(.+?)\.?$/ ) ) ) {
				proveniencia = m[ 1 ];
				no.remove();
			} else if ( /^Estreia indicada na fonte:/.test( texto ) ) {
				no.remove();
			} else if ( !no.matches( '.mw-empty-elt, link, meta' ) && ( texto || no.querySelector( 'img, video, audio, table, iframe' ) ) ) {
				bio.appendChild( no );
			}
		} );

		// ficha: nome completo (se não vier da predefinição) e "No clube"
		var ficha = raiz.querySelector( '.rb-jog-ficha' );
		var epocas = ( raiz.dataset.epocas || '' ).match( /\d{4}-\d{2}/g ) || [];
		var primeiraLinha = ficha.querySelector( '.rb-jog-ficha__linha span' );
		if ( nomeCompleto && ( !primeiraLinha || primeiraLinha.textContent !== 'Nome' ) ) {
			ficha.insertBefore( el( 'div', { class: 'rb-jog-ficha__linha' }, [ el( 'span', { text: 'Nome' } ), el( 'span', { text: nomeCompleto } ) ] ), ficha.querySelector( '.rb-pp-rotulo' ).nextSibling );
		}

		// estrutura: separadores, painéis e lateral
		var separadores = el( 'nav', { class: 'rb-jog-separadores', 'aria-label': 'Secções da página' } );
		var principal = el( 'div', { class: 'rb-jog-principal' } );
		var lateral = raiz.querySelector( '.rb-jog-lateral' );
		var paineis = {
			resumo: el( 'div', { class: 'rb-jog-painel', 'data-painel': 'resumo' } ),
			carreira: el( 'div', { class: 'rb-jog-painel', 'data-painel': 'carreira' } ),
			galeria: el( 'div', { class: 'rb-jog-painel', 'data-painel': 'galeria' } ),
			historico: el( 'div', { class: 'rb-jog-painel', 'data-painel': 'historico' } )
		};
		Object.keys( paineis ).forEach( function ( k ) {
			principal.appendChild( paineis[ k ] );
		} );
		var corpo = el( 'div', { class: 'rb-jog-corpo' }, [ principal, lateral ] );
		raiz.appendChild( separadores );
		raiz.appendChild( corpo );

		var botoes = {};
		var historicoCarregado = false;
		function abrir( k, rolar ) {
			if ( k === 'historico' && !historicoCarregado ) {
				historicoCarregado = true;
				criarHistoricoPagina( api, paineis.historico, mw.config.get( 'wgPageName' ) );
			}
			Object.keys( paineis ).forEach( function ( p ) {
				paineis[ p ].hidden = p !== k;
				botoes[ p ].setAttribute( 'aria-current', p === k ? 'page' : 'false' );
			} );
			corpo.dataset.separador = k;
			if ( history.replaceState ) {
				history.replaceState( null, '', k === 'resumo' ? location.pathname + location.search : '#' + k );
			}
			if ( rolar ) {
				separadores.scrollIntoView( { behavior: 'smooth', block: 'start' } );
			}
		}
		[ [ 'resumo', 'Resumo' ], [ 'carreira', 'Carreira' ], [ 'galeria', 'Galeria' ], [ 'historico', 'Histórico' ] ].forEach( function ( s ) {
			var a = el( 'a', { href: '#' + s[ 0 ], text: s[ 1 ] } );
			a.addEventListener( 'click', function ( e ) {
				e.preventDefault();
				abrir( s[ 0 ] );
			} );
			botoes[ s[ 0 ] ] = a;
			separadores.appendChild( a );
		} );
		// editar a página, encostado à direita da barra
		separadores.appendChild( botaoEditar( 'Jogador' ) );
		abrir( /^#(carreira|galeria|historico)$/.test( location.hash ) ? location.hash.slice( 1 ) : 'resumo' );
		// "Ver histórico" no cartão da última edição abre o separador
		var verHistorico = el( 'a', { href: '#historico', text: 'Ver histórico' } );
		verHistorico.addEventListener( 'click', function ( e ) {
			e.preventDefault();
			abrir( 'historico', true );
		} );

		// títulos no topo, à direita
		var titulos = lerTitulos( raiz.dataset.titulos );
		if ( titulos.length ) {
			raiz.querySelector( '.rb-jog-hero__conteudo' ).appendChild( titulosNoTopo( api, titulos, false ) );
		}
		// lateral: ficha (com os clubes), contribuir e última edição
		var intervalo = intervaloEpocas( raiz.dataset.epocas );
		var linhaClube = ficha.querySelector( '[data-linha="no-clube"] span:last-child' );
		linhasClubes( ficha, ( raiz.dataset.clubes || '' ).split( ',' ).map( function ( c ) {
			return c.trim();
		} ).filter( Boolean ), proveniencia, intervalo );
		[ cartaoContribuir( 'Tem fotografias, autógrafos ou recortes de ' + nome + '?' ), cartaoUltimaEdicao( api, verHistorico ) ].forEach( function ( c ) {
			if ( c ) {
				c.classList.add( 'rb-jog-lateral__resumo' );
				lateral.appendChild( c );
			}
		} );
		lateral.querySelector( '.rb-jog-contribuir' ).classList.remove( 'rb-jog-lateral__resumo' ); // aparece também na galeria
		ficha.classList.add( 'rb-jog-lateral__resumo' );

		// números do topo que dependem de contas
		function numero( chave, valor ) {
			var item = raiz.querySelector( '[data-numero="' + chave + '"]' );
			if ( item && valor !== '' && valor !== null && valor !== undefined ) {
				item.querySelector( '.rb-jog-numeros__valor' ).textContent = valor;
			}
		}
		numero( 'titulos', titulos.length );
		numero( 'epocas', epocas.length );

		// biografia já aqui, sem esperar pelos dados
		paineis.resumo.appendChild( cartaoBiografia( bio, nome ) );

		var galeria = criarGaleria( api, paineis.galeria, nome, raiz.dataset.foto );

		var jogosTotal = Number( raiz.dataset.jogos ) || 0;
		var golosTotal = Number( raiz.dataset.golos ) || 0;
		colocarBandeiras( raiz );
		var dados = $.when( dadosJogador( api, pagina ), lugaresDeSempre( api, jogosTotal, golosTotal ) ).then( function ( d, lugares ) {
			var ultimaDoJogador = epocas[ epocas.length - 1 ];
			var noPlantel = !raiz.dataset.falecido && ultimaDoJogador && ultimaDoJogador === d.ultimaEpoca;

			// "No clube": "Desde 2016" para quem está no plantel, "1995–2001" para os restantes
			if ( linhaClube && epocas.length ) {
				linhaClube.textContent = noPlantel ? 'Desde ' + epocas[ 0 ].slice( 0, 4 ) : intervalo;
			}
			if ( noPlantel ) {
				var etiquetas = raiz.querySelector( '.rb-jog-hero__etiquetas' );
				etiquetas.insertBefore( el( 'span', { class: 'rb-jog-etiqueta', text: 'Plantel ' + epocaBonita( d.ultimaEpoca ) } ), etiquetas.firstChild );
			}
			// destaques escritos à mão ("Internacional A, Lenda do clube") viram etiquetas separadas
			var lista = raiz.querySelector( '.rb-jog-etiqueta--lista' );
			if ( lista ) {
				lista.textContent.split( ',' ).forEach( function ( t ) {
					if ( t.trim() ) {
						lista.parentNode.insertBefore( el( 'span', { class: 'rb-jog-etiqueta', text: t.trim() } ), lista );
					}
				} );
				lista.remove();
			}

			// melhor época: estatísticas declaradas ou, sem elas, golos das fichas de jogo
			var melhor = null;
			d.estatisticas.forEach( function ( e ) {
				if ( e.epoca && e.competicao === 'Total' && ( !melhor || Number( e.golos ) > melhor.golos ) ) {
					melhor = { epoca: e.epoca, golos: Number( e.golos ) || 0 };
				}
			} );
			if ( !melhor ) {
				var porEpoca = {};
				d.jogos.forEach( function ( j ) {
					porEpoca[ j.epoca ] = ( porEpoca[ j.epoca ] || 0 ) + j.golos;
					if ( !melhor || porEpoca[ j.epoca ] > melhor.golos ) {
						melhor = { epoca: j.epoca, golos: porEpoca[ j.epoca ] };
					}
				} );
			}
			numero( 'melhor-epoca', melhor ? String( melhor.golos ) : '' );

			// descrição automática, quando não foi escrita na predefinição
			var descricao = raiz.querySelector( '.rb-jog-hero__descricao' );
			if ( descricao && !descricao.textContent.trim() ) {
				var posicao = raiz.dataset.posicao || 'Jogador';
				var quando = noPlantel ? ' desde ' + ( epocas[ 0 ] || '' ).slice( 0, 4 ) :
					epocas.length === 1 ? ' na época ' + epocaBonita( epocas[ 0 ] ) :
					intervalo ? ' entre ' + intervalo.replace( '–', ' e ' ) : '';
				var partesDesc = [ posicao + ' do SC Braga' + quando + '.' ];
				if ( jogosTotal ) {
					partesDesc.push( textoJogos( jogosTotal ) + ( golosTotal ? ' e ' + textoGolos( golosTotal ) : '' ) + ' pelo clube.' );
				}
				if ( lugares[ 0 ] && lugares[ 0 ] <= 10 ) {
					partesDesc.push( ordinal( lugares[ 0 ] ) + ' jogador com mais jogos da história.' );
				}
				descricao.textContent = partesDesc.join( ' ' );
			}

			var marcos = marcosCarreira( d, titulos, !noPlantel );
			// percurso (à esquerda) e recordes (à direita)
			var lado = [ cartaoMomentos( marcos ), cartaoMarcas( lugares[ 0 ], lugares[ 1 ], melhor ) ].filter( Boolean );
			if ( lado.length ) {
				paineis.resumo.appendChild( el( 'div', { class: 'rb-jog-lado-a-lado' + ( lado.length === 1 ? ' rb-jog-lado-a-lado--um' : '' ) }, lado ) );
			}
			var marcantes = cartaoJogosMarcantes( jogosMarcantes( d.jogos ), function () {
				abrir( 'carreira', true );
			} );
			if ( marcantes ) {
				paineis.resumo.appendChild( marcantes );
			}
			// quem também foi treinador do SC Braga
			if ( comoTreinador ) {
				dadosTreinador( api, pagina ).then( function ( t ) {
					if ( t.jogos ) {
						paineis.resumo.appendChild( cartaoComoTreinador( t ) );
					}
				} );
			}
			if ( d.jogos.length || d.estatisticas.length ) {
				paineis.carreira.appendChild( cartaoDesempenho( d ) );
			} else {
				paineis.carreira.appendChild( el( 'div', { class: 'rb-jog-cartao' }, [
					el( 'p', { class: 'rb-jog-vazio', text: 'Ainda não há fichas de jogo nem estatísticas de ' + nome + '.' } )
				] ) );
			}
			var c = cartaoMarcos( marcos );
			if ( c ) {
				paineis.carreira.appendChild( c );
			}
		} );
		return Promise.all( [ dados, galeria ] );
	}

	/* ------------------------------------------------------------------
	   20. Página do jogo
	   A predefinição Infobox Jogo desenha o topo (equipas e resultado) e a
	   ficha. Aqui monta-se o resto, só com o lado do SC Braga (é o que as
	   fichas registam); os golos do adversário aparecem sem marcador,
	   como "Golo do <adversário>":
	   - primeiro o jogo: título, crónica (o texto da página) e os dados
	     em contexto (eliminatória, historial, forma e lugar na época),
	     e as grandes penalidades;
	   - depois a cronologia e o onze inicial (com o banco) lado a lado;
	   - lateral: ficha, jogo anterior e seguinte, contribuir e última edição.
	   ------------------------------------------------------------------ */

	// minuto para ordenar: "45+2" → 45.02, "1p" → 1
	function valorMinuto( m ) {
		var p = String( m || '' ).match( /^(\d+)(?:\+(\d+))?/ );
		return p ? Number( p[ 1 ] ) + ( p[ 2 ] ? Number( p[ 2 ] ) / 100 : 0 ) : 999;
	}

	function textoMinuto( m ) {
		var p = String( m || '' ).match( /^(\d+(?:\+\d+)?)/ );
		return p ? p[ 1 ] + '′' : '';
	}

	// "Final" + "Taça de Portugal" + "2015-16" → "Final da Taça de Portugal 2015/16"
	function tituloJogo( d ) {
		var prova = d.competicao || 'Jogo';
		var de = /^(Campeonato|Torneio)/.test( prova ) ? ' do ' : ' da ';
		var fase = d.fase ? d.fase.replace( /,.*$/, '' ) : '';
		return ( fase && !/^Jornada/.test( fase ) ? fase + de : '' ) + prova + ( /^Jornada/.test( fase ) ? ' · ' + fase : '' );
	}

	// iniciais para quem não tem foto: "Rui Fonte" → "RF"
	function iniciais( nome ) {
		return nome.split( ' ' ).filter( Boolean ).map( function ( p ) {
			return p.charAt( 0 );
		} ).slice( 0, 2 ).join( '' ).toUpperCase();
	}

	// "extras": outros nomes cuja ficha também é precisa (os suplentes não utilizados)
	function dadosJogo( api, pagina, extras ) {
		var nome = entreAspas( pagina );
		return $.when(
			cargo( api, { tables: 'Participacoes', fields: 'jogador,numero,capitao,titular', where: '_pageName=' + nome, order_by: '_ID', limit: 60 } ),
			cargo( api, { tables: 'Substituicoes', fields: 'sai,entra,minuto,ordinal', where: '_pageName=' + nome, limit: 30 } ),
			cargo( api, { tables: 'Golos', fields: 'jogador,minuto,tipo,ordinal', where: '_pageName=' + nome, limit: 30 } ),
			cargo( api, { tables: 'Cartoes', fields: 'jogador,minuto,cor,ordinal', where: '_pageName=' + nome, limit: 30 } )
		).then( function ( participacoes, substituicoes, golos, cartoes ) {
			var nomes = participacoes.map( function ( p ) {
				return p.jogador;
			} ).concat( extras || [] ).filter( function ( n, i, lista ) {
				return n && lista.indexOf( n ) === i;
			} ).map( entreAspas );
			var jogadores = nomes.length ? cargo( api, {
				tables: 'Jogadores',
				fields: '_pageName=pagina,posicao,foto',
				where: '_pageName IN (' + nomes.join( ',' ) + ')',
				limit: 100
			} ) : $.Deferred().resolve( [] ).promise();
			return jogadores.then( function ( fichas ) {
				var porNome = {};
				fichas.forEach( function ( f ) {
					porNome[ f.pagina ] = f;
				} );
				return { participacoes: participacoes, substituicoes: substituicoes, golos: golos, cartoes: cartoes, fichas: porNome };
			} );
		} );
	}

	// jogo anterior e jogo seguinte do SC Braga
	function jogosRelacionados( api, d ) {
		var campos = '_pageName=pagina,data,epoca,competicao,fase,adversario,local,golos_braga=gb,golos_adversario=ga,penaltis,resultado';
		return $.when(
			d.data ? cargo( api, { tables: 'Jogos', fields: campos, where: 'data<' + entreAspas( d.data ), order_by: 'data DESC', limit: 1 } ) : [],
			d.data ? cargo( api, { tables: 'Jogos', fields: campos, where: 'data>' + entreAspas( d.data ), order_by: 'data', limit: 1 } ) : []
		).then( function ( anterior, seguinte ) {
			return { anterior: anterior[ 0 ], seguinte: seguinte[ 0 ] };
		} );
	}

	function textoResultado( j ) {
		if ( j.penaltis ) {
			var p = j.penaltis.split( '-' );
			return j.gb + '–' + j.ga + ' · ' + ( Number( p[ 0 ] ) > Number( p[ 1 ] ) ? 'venceu' : 'perdeu' ) + ' g.p.';
		}
		return ( j.resultado || '' ) + ' ' + j.gb + '–' + j.ga;
	}

	// ---- cartões do corpo ----

	// o jogo em contexto: eliminatória (agregado), historial com o adversário,
	// forma antes do jogo e lugar na época — tudo a partir da tabela dos jogos
	function cartaoContexto( api, d ) {
		var gb = Number( d.gb ), ga = Number( d.ga );
		var seccao = el( 'div', { class: 'rb-jogo-contexto' } );
		var dados = el( 'div', { class: 'rb-jogo-contexto__dados' } );
		seccao.appendChild( dados );
		function item( rotulo, valor, extra ) {
			dados.appendChild( el( 'div', { class: 'rb-jogo-contexto__item' }, [
				el( 'span', { class: 'rb-pp-rotulo', text: rotulo } ),
				valor,
				extra ? el( 'small', { text: extra } ) : document.createTextNode( '' )
			] ) );
		}
		var campos = '_pageName=pagina,data,golos_braga=gb,golos_adversario=ga,penaltis,resultado,fase,local';
		var pedidos = [
			// a outra mão da eliminatória, se houver (mesma prova, época e fase)
			d.fase && !/^Jornada/.test( d.fase ) ? cargo( api, {
				tables: 'Jogos', fields: campos,
				where: 'competicao=' + entreAspas( d.competicao ) + ' AND epoca=' + entreAspas( d.epoca ) + ' AND fase=' + entreAspas( d.fase ) +
					' AND _pageName<>' + entreAspas( mw.config.get( 'wgTitle' ) ),
				limit: 2
			} ) : [],
			cargo( api, { tables: 'Jogos', fields: 'resultado,COUNT(*)=n', where: 'adversario=' + entreAspas( d.adversario ), group_by: 'resultado', limit: 5 } ),
			d.data ? cargo( api, { tables: 'Jogos', fields: campos, where: 'data<' + entreAspas( d.data ) + ' AND tipo="Oficial"', order_by: 'data DESC', limit: 5 } ) : [],
			d.data && d.epoca ? cargo( api, { tables: 'Jogos', fields: 'COUNT(*)=n,SUM(data<=' + entreAspas( d.data ) + ')=ate', where: 'epoca=' + entreAspas( d.epoca ) + ' AND tipo="Oficial"', limit: 1 } ) : []
		];
		$.when.apply( $, pedidos ).then( function ( outra, historial, forma, epoca ) {
			// eliminatória a duas mãos
			if ( outra && outra.length === 1 ) {
				var o = outra[ 0 ];
				var agB = gb + Number( o.gb ), agA = ga + Number( o.ga );
				var esteDepois = ( d.data || '' ) > ( o.data || '' );
				var desfecho = '';
				if ( esteDepois ) {
					if ( d.penaltis ) {
						var p2 = d.penaltis.split( '-' );
						desfecho = Number( p2[ 0 ] ) > Number( p2[ 1 ] ) ? 'SC Braga apurado nos penáltis' : 'SC Braga eliminado nos penáltis';
					} else if ( agB !== agA ) {
						desfecho = agB > agA ? 'SC Braga apurado' : 'SC Braga eliminado';
					}
				}
				item( 'Eliminatória', el( 'b', { text: 'Agregado ' + agB + '–' + agA } ),
					( esteDepois ? '2.ª mão' : '1.ª mão' ) + ( desfecho ? ' · ' + desfecho : '' ) );
			}
			// historial com o adversário
			var h = { 'Vitória': 0, 'Empate': 0, 'Derrota': 0 };
			( historial || [] ).forEach( function ( x ) {
				if ( h[ x.resultado ] !== undefined ) {
					h[ x.resultado ] = Number( x.n );
				}
			} );
			var totalH = h[ 'Vitória' ] + h[ 'Empate' ] + h[ 'Derrota' ];
			if ( totalH ) {
				item( 'Historial com o ' + d.adversario, el( 'b', { text: h[ 'Vitória' ] + 'V · ' + h[ 'Empate' ] + 'E · ' + h[ 'Derrota' ] + 'D' } ),
					textoJogos( totalH ) + ' no total' );
			}
			// forma: os últimos jogos antes deste
			if ( forma && forma.length ) {
				var bolas = el( 'span', { class: 'rb-jogo-forma' } );
				forma.slice().reverse().forEach( function ( j ) {
					var letra = j.resultado === 'Vitória' ? 'V' : j.resultado === 'Derrota' ? 'D' : 'E';
					bolas.appendChild( el( 'a', {
						class: 'rb-jogo-forma__bola rb-jogo-forma__bola--' + letra.toLowerCase(),
						href: mw.util.getUrl( j.pagina ),
						title: j.pagina + ' · ' + j.gb + '–' + j.ga,
						text: letra
					} ) );
				} );
				item( 'Forma antes do jogo', bolas, 'Últimos ' + forma.length + ' jogos oficiais' );
			}
			// lugar na época
			var e = epoca && epoca[ 0 ];
			if ( e && Number( e.n ) ) {
				item( 'Na época ' + epocaBonita( d.epoca ), el( 'b', { text: 'Jogo ' + e.ate + ' de ' + e.n } ), 'jogos oficiais' );
			}
		} );
		return seccao;
	}

	function cartaoCronica( texto, d, edicao ) {
		var cartao = el( 'section', { class: 'rb-jog-cartao rb-jogo-cronica' }, [
			el( 'div', { class: 'rb-pp-rotulo', text: 'O jogo' } )
		] );
		var titulo = el( 'h1', { class: 'rb-jogo-cronica__titulo' }, [ document.createTextNode( tituloJogo( d ) + ' ' ) ] );
		if ( d.epoca ) {
			titulo.appendChild( el( 'em', { text: epocaBonita( d.epoca ) } ) );
		}
		cartao.appendChild( titulo );
		cartao.appendChild( edicao );
		if ( texto.childNodes.length ) {
			cartao.appendChild( texto );
		} else {
			cartao.appendChild( el( 'p', { class: 'rb-jog-vazio' }, [
				document.createTextNode( 'Ainda ninguém escreveu a crónica deste jogo. ' ),
				el( 'a', { href: urlFormulario( 'Jogo' ), text: 'Escrever a crónica' } )
			] ) );
		}
		return cartao;
	}

	// "Penáltis: Pedro Santos (m), Hassan (f)" → [{ nome, marcou }]
	function lerPenaltis( texto ) {
		return texto.replace( /^Penáltis:\s*/, '' ).replace( /\.\s*$/, '' ).split( ',' ).map( function ( p ) {
			var m = p.trim().match( /^(.*?)\s*\((\w)\)$/ );
			return m ? { nome: m[ 1 ], marcou: m[ 2 ] === 'm' } : { nome: p.trim(), marcou: true };
		} ).filter( function ( p ) {
			return p.nome;
		} );
	}

	function cartaoPenaltis( d, cobradores ) {
		if ( !d.penaltis ) {
			return null;
		}
		var p = d.penaltis.split( '-' );
		var cartao = cartaoJogador( 'Desempate', 'Grandes penalidades' );
		var braga = el( 'div', { class: 'rb-jogo-penaltis__linha' }, [ el( 'b', { text: 'SC Braga' } ) ] );
		var lista = el( 'div', { class: 'rb-jogo-penaltis__lista' } );
		cobradores.forEach( function ( c ) {
			lista.appendChild( el( 'span', { class: 'rb-jogo-penalti' + ( c.marcou ? '' : ' rb-jogo-penalti--falhado' ) }, [
				el( 'span', { class: 'rb-jogo-penalti__sinal', text: c.marcou ? '✓' : '✕' } ),
				el( 'span', { text: c.nome } )
			] ) );
		} );
		if ( !cobradores.length ) {
			lista.appendChild( el( 'span', { class: 'rb-jog-nota', text: 'Marcadores por documentar.' } ) );
		}
		braga.appendChild( lista );
		braga.appendChild( el( 'span', { class: 'rb-jogo-penaltis__total', text: p[ 0 ] } ) );
		cartao.appendChild( braga );
		cartao.appendChild( el( 'div', { class: 'rb-jogo-penaltis__linha' }, [
			el( 'b', { text: d.adversario } ),
			el( 'div', { class: 'rb-jogo-penaltis__lista' }, [ el( 'span', { class: 'rb-jog-nota', text: 'Cobradores do adversário não registados.' } ) ] ),
			el( 'span', { class: 'rb-jogo-penaltis__total', text: p[ 1 ] } )
		] ) );
		return cartao;
	}

	function cartaoCronologia( d, dados, prolongamento ) {
		var eventos = [];
		dados.golos.forEach( function ( g ) {
			eventos.push( {
				minuto: g.minuto,
				tipo: 'golo',
				titulo: g.tipo === 'Autogolo' ? 'Autogolo de ' + g.jogador : g.jogador,
				texto: g.tipo === 'Penálti' ? 'De penálti.' : ''
			} );
		} );
		dados.cartoes.forEach( function ( c ) {
			eventos.push( { minuto: c.minuto, tipo: c.cor === 'Vermelho' ? 'vermelho' : 'amarelo', titulo: c.jogador } );
		} );
		dados.substituicoes.forEach( function ( s ) {
			eventos.push( { minuto: s.minuto, tipo: 'troca', titulo: s.entra, texto: 'Sai ' + s.sai } );
		} );
		eventos.sort( function ( a, b ) {
			return valorMinuto( a.minuto ) - valorMinuto( b.minuto );
		} );
		// golos do adversário: sem marcador nem minuto nas fichas
		var golosAdversario = Number( d.ga ) || 0;
		for ( var i = 0; i < golosAdversario; i++ ) {
			eventos.push( { minuto: '', tipo: 'golo-adversario', titulo: d.adversario, texto: 'Marcador por documentar' } );
		}
		if ( d.gb !== '' || d.ga !== '' ) {
			eventos.push( { minuto: prolongamento ? '120' : '90', tipo: 'fim', titulo: prolongamento ? 'Fim do prolongamento' : 'Fim do jogo', texto: 'SC Braga ' + d.gb + '–' + d.ga + ' ' + d.adversario + '.' } );
		}
		if ( d.penaltis ) {
			var p = d.penaltis.split( '-' );
			var ganhou = Number( p[ 0 ] ) > Number( p[ 1 ] );
			eventos.push( { minuto: 'g.p.', tipo: 'penaltis', titulo: ( ganhou ? 'SC Braga vence' : 'SC Braga perde' ) + ' nos penáltis (' + p[ 0 ] + '–' + p[ 1 ] + ')' } );
		}
		if ( !eventos.length ) {
			return null;
		}
		var cartao = cartaoJogador( 'Minuto a minuto', 'Cronologia' );
		var lista = el( 'ol', { class: 'rb-jogo-cronologia' } );
		eventos.forEach( function ( e ) {
			lista.appendChild( el( 'li', { class: 'rb-jogo-evento rb-jogo-evento--' + e.tipo }, [
				el( 'span', { class: 'rb-jogo-evento__minuto', text: e.minuto === 'g.p.' ? 'g.p.' : textoMinuto( e.minuto ) || '—' } ),
				el( 'span', { class: 'rb-jogo-evento__icone', 'aria-hidden': 'true' } ),
				el( 'span', { class: 'rb-jogo-evento__texto' }, [
					el( 'b', { text: e.titulo } ),
					e.texto ? el( 'small', { text: e.texto } ) : document.createTextNode( '' )
				] )
			] ) );
		} );
		cartao.appendChild( lista );
		return cartao;
	}

	// onze inicial no campo: guarda-redes em baixo, avançados em cima (posição da ficha de cada jogador)
	// marcas de um jogador no campo ou no banco: golos, cartões e substituição
	function marcasJogador( nome, contas, saiuAos, entrou ) {
		var marcas = el( 'span', { class: 'rb-jogo-jogador__marcas' } );
		var g = contas.golos[ nome ];
		if ( g ) {
			marcas.appendChild( el( 'span', { class: 'rb-jogo-marca rb-jogo-marca--golo', title: textoGolos( g ), text: g > 1 ? '×' + g : '' } ) );
		}
		if ( contas.cartoes[ nome ] ) {
			marcas.appendChild( el( 'span', { class: 'rb-jogo-marca rb-jogo-marca--' + contas.cartoes[ nome ], title: 'Cartão ' + contas.cartoes[ nome ] } ) );
		}
		if ( entrou ) {
			marcas.appendChild( el( 'span', { class: 'rb-jogo-marca rb-jogo-marca--saiu', title: 'Entrou' } ) );
		}
		if ( saiuAos !== undefined ) {
			marcas.appendChild( el( 'span', { class: 'rb-jogo-marca rb-jogo-marca--saiu', title: 'Substituído' + ( saiuAos ? ' aos ' + textoMinuto( saiuAos ) : '' ), text: textoMinuto( saiuAos ) } ) );
		}
		return marcas;
	}

	function caraJogador( nome, ficha ) {
		return fotoPessoa( ficha && ficha.foto );
	}

	// nome da página de um suplente (a ligação pode mostrar outro texto)
	function nomeSuplente( a ) {
		return ( a.getAttribute( 'title' ) || a.textContent ).replace( / \(página não existe\)$/, '' ).trim();
	}

	// formação escolhida no jogo (campos "formacao" e "onze" da infobox, ou {{Formação}} na página):
	// o esquema ("4-3-3") e, se vierem, os nomes pela ordem dos lugares:
	// guarda-redes, depois cada linha (defesas, médios, avançados) da direita para a esquerda
	function lerFormacao() {
		var no = document.querySelector( '.rb-formacao' ) || document.querySelector( '.rb-jogo[ data-formacao ]' );
		var texto = no && ( no.dataset.esquema || no.dataset.formacao );
		if ( !texto ) {
			return null;
		}
		var esquema = texto.split( '-' ).map( Number ).filter( function ( n ) {
			return n > 0;
		} );
		var nomes = ( no.dataset.jogadores || no.dataset.onze || '' ).split( ',' ).map( function ( n ) {
			return n.trim();
		} ).filter( Boolean );
		return esquema.length ? { esquema: esquema, nomes: nomes } : null;
	}

	// linhas do campo, de cima (avançados) para baixo (guarda-redes)
	function linhasDoOnze( titulares, fichas, formacao ) {
		if ( formacao ) {
			var ordem = titulares.slice();
			if ( formacao.nomes.length ) {
				// primeiro os nomes escolhidos, pela ordem dada; os que faltarem vão no fim
				ordem = formacao.nomes.map( function ( n ) {
					return titulares.filter( function ( p ) {
						return p.jogador === n;
					} )[ 0 ];
				} ).filter( Boolean );
				titulares.forEach( function ( p ) {
					if ( ordem.indexOf( p ) < 0 ) {
						ordem.push( p );
					}
				} );
			}
			var linhas = [ ordem.slice( 0, 1 ) ];
			var i = 1;
			formacao.esquema.forEach( function ( n ) {
				linhas.push( ordem.slice( i, i + n ) );
				i += n;
			} );
			if ( i < ordem.length ) {
				linhas[ linhas.length - 1 ] = linhas[ linhas.length - 1 ].concat( ordem.slice( i ) );
			}
			return linhas.reverse();
		}
		var porPosicao = { 'Avançado': [], 'Médio': [], 'Defesa': [], 'Guarda-redes': [] };
		titulares.forEach( function ( p ) {
			var pos = ( fichas[ p.jogador ] || {} ).posicao;
			( porPosicao[ pos ] || porPosicao[ 'Médio' ] ).push( p );
		} );
		return [ porPosicao[ 'Avançado' ], porPosicao[ 'Médio' ], porPosicao[ 'Defesa' ], porPosicao[ 'Guarda-redes' ] ];
	}

	// ordem do banco: guarda-redes, defesas, médios e avançados
	var ORDEM_POSICOES = [ 'Guarda-redes', 'Defesa', 'Médio', 'Avançado' ];

	function cartaoOnze( d, dados, suplentes, formacao ) {
		var titulares = dados.participacoes.filter( function ( p ) {
			return p.titular === 'Sim';
		} );
		if ( !titulares.length ) {
			return null;
		}
		var contas = { golos: {}, cartoes: {} };
		dados.golos.forEach( function ( g ) {
			if ( g.tipo !== 'Autogolo' ) {
				contas.golos[ g.jogador ] = ( contas.golos[ g.jogador ] || 0 ) + 1;
			}
		} );
		dados.cartoes.forEach( function ( c ) {
			contas.cartoes[ c.jogador ] = c.cor === 'Vermelho' ? 'vermelho' : ( contas.cartoes[ c.jogador ] || 'amarelo' );
		} );
		var saiu = {};
		dados.substituicoes.forEach( function ( s ) {
			saiu[ s.sai ] = s.minuto || '';
		} );
		var linhas = linhasDoOnze( titulares, dados.fichas, formacao );
		var campo = el( 'div', { class: 'rb-jogo-campo' }, [ el( 'span', { class: 'rb-jogo-campo__area', 'aria-hidden': 'true' } ), el( 'span', { class: 'rb-jogo-campo__meio', 'aria-hidden': 'true' } ) ] );
		linhas.forEach( function ( linha ) {
			if ( !linha.length ) {
				return;
			}
			// pela ordem da ficha, da direita para a esquerda
			var fila = el( 'div', { class: 'rb-jogo-campo__linha' } );
			linha.slice().reverse().forEach( function ( p ) {
				fila.appendChild( el( 'a', { class: 'rb-jogo-jogador', href: mw.util.getUrl( p.jogador ) }, [
					el( 'span', { class: 'rb-jogo-jogador__cara' + ( p.capitao === 'Sim' ? ' rb-jogo-jogador__cara--capitao' : '' ) }, [ caraJogador( p.jogador, dados.fichas[ p.jogador ] ) ] ),
					marcasJogador( p.jogador, contas, saiu[ p.jogador ] ),
					el( 'span', { class: 'rb-jogo-jogador__nome', text: p.jogador.replace( / \(.*\)$/, '' ) } )
				] ) );
			} );
			campo.appendChild( fila );
		} );
		var cabecalho = el( 'div', { class: 'rb-jogo-campo__cabecalho' }, [
			el( 'span', { class: 'rb-jogo-campo__equipa' }, [ el( 'img', { src: enderecoFicheiro( RB.logo ), alt: '' } ), document.createTextNode( 'SC Braga' ) ] ),
			d.treinador ? el( 'span', {}, [ document.createTextNode( 'Treinador: ' ), ligacaoPagina( d.treinador ) ] ) : document.createTextNode( '' )
		] );

		// banco de suplentes, por baixo do campo: por posição (guarda-redes, defesas, médios, avançados)
		var entrouNoJogo = {};
		dados.substituicoes.forEach( function ( s ) {
			entrouNoJogo[ s.entra ] = true;
		} );
		var entraram = dados.substituicoes.slice().sort( function ( a, b ) {
			return valorMinuto( a.minuto ) - valorMinuto( b.minuto );
		} ).map( function ( s ) {
			return s.entra;
		} );
		dados.participacoes.forEach( function ( p ) {
			if ( p.titular !== 'Sim' && entraram.indexOf( p.jogador ) < 0 ) {
				entraram.push( p.jogador );
			}
		} );
		var banco = entraram.concat( suplentes.map( nomeSuplente ) ).filter( function ( nome, i, lista ) {
			return nome && lista.indexOf( nome ) === i;
		} );
		var lugarNoBanco = function ( nome ) {
			var i = ORDEM_POSICOES.indexOf( ( dados.fichas[ nome ] || {} ).posicao );
			return i < 0 ? ORDEM_POSICOES.length : i;
		};
		banco = banco.map( function ( nome, i ) {
			return { nome: nome, i: i };
		} ).sort( function ( a, b ) {
			return lugarNoBanco( a.nome ) - lugarNoBanco( b.nome ) || a.i - b.i;
		} ).map( function ( b ) {
			return b.nome;
		} );
		var caixa = el( 'div', { class: 'rb-jogo-campo-caixa' }, [ cabecalho, campo ] );
		if ( banco.length ) {
			var fila = el( 'div', { class: 'rb-jogo-banco-campo__lista' } );
			banco.forEach( function ( nome ) {
				fila.appendChild( el( 'a', { class: 'rb-jogo-suplente', href: mw.util.getUrl( nome ) }, [
					el( 'span', { class: 'rb-jogo-jogador__cara' }, [ caraJogador( nome, dados.fichas[ nome ] ) ] ),
					el( 'span', { class: 'rb-jogo-suplente__nome', text: nome } ),
					marcasJogador( nome, contas, saiu[ nome ], entrouNoJogo[ nome ] )
				] ) );
			} );
			caixa.appendChild( el( 'div', { class: 'rb-jogo-banco-campo' }, [ el( 'b', { text: 'Banco de suplentes' } ), fila ] ) );
		}

		var legenda = el( 'div', { class: 'rb-jogo-legenda' }, [
			el( 'span', {}, [ el( 'span', { class: 'rb-jogo-marca rb-jogo-marca--golo' } ), document.createTextNode( 'Golo' ) ] ),
			el( 'span', {}, [ el( 'span', { class: 'rb-jogo-marca rb-jogo-marca--amarelo' } ), document.createTextNode( 'Amarelo' ) ] ),
			el( 'span', {}, [ el( 'span', { class: 'rb-jogo-marca rb-jogo-marca--vermelho' } ), document.createTextNode( 'Vermelho' ) ] ),
			el( 'span', {}, [ el( 'span', { class: 'rb-jogo-marca rb-jogo-marca--saiu' } ), document.createTextNode( 'Substituído' ) ] )
		] );
		var cartao = cartaoJogador( 'Equipa', 'Onze inicial', legenda );
		cartao.appendChild( caixa );
		cartao.appendChild( el( 'p', { class: 'rb-jog-nota', text: ( formacao ? 'Formação ' + formacao.esquema.join( '-' ) + '.' : 'Posições a partir da ficha de cada jogador.' ) + ' O onze do adversário não é registado no wiki.' } ) );
		return cartao;
	}

	function cartaoVizinhos( rel ) {
		if ( !rel.anterior && !rel.seguinte ) {
			return null;
		}
		var caixa = el( 'div', { class: 'rb-jogo-vizinhos' } );
		[ [ rel.anterior, 'Jogo anterior', 'rb-jogo-vizinho--anterior' ], [ rel.seguinte, 'Jogo seguinte', 'rb-jogo-vizinho--seguinte' ] ].forEach( function ( v ) {
			var j = v[ 0 ];
			if ( !j ) {
				return;
			}
			var letra = j.resultado === 'Vitória' ? 'v' : j.resultado === 'Derrota' ? 'd' : j.resultado === 'Empate' ? 'e' : '';
			caixa.appendChild( el( 'a', { class: 'rb-jogo-vizinho ' + v[ 2 ], href: mw.util.getUrl( j.pagina ) }, [
				el( 'span', { class: 'rb-jogo-vizinho__rotulo', text: v[ 1 ] } ),
				el( 'span', { class: 'rb-jogo-vizinho__prova', text: [ dataCurta( j.data ), j.competicao ].filter( Boolean ).join( ' · ' ) } ),
				el( 'b', { class: 'rb-jogo-vizinho__placar', text: placar( j ) } ),
				letra ? el( 'span', { class: 'rb-jogo-vizinho__resultado rb-jogo-forma__bola rb-jogo-forma__bola--' + letra, text: letra.toUpperCase() } ) : document.createTextNode( '' )
			] ) );
		} );
		return caixa;
	}

	// ---- montagem ----

	function criarPaginaJogo( api ) {
		var raiz = document.querySelector( '.rb-jogo' );
		if ( !raiz ) {
			return Promise.resolve();
		}
		var pagina = mw.config.get( 'wgTitle' );
		var formacao = lerFormacao();   // lida antes de o texto da página ser arrumado
		var d = {
			adversario: raiz.dataset.adversario || '?',
			local: raiz.dataset.local,
			data: raiz.dataset.data,
			epoca: raiz.dataset.epoca,
			competicao: raiz.dataset.competicao,
			fase: raiz.dataset.fase,
			penaltis: raiz.dataset.penaltis,
			treinador: raiz.dataset.treinador,
			gb: raiz.querySelector( '.rb-jogo-resultado__braga' ).textContent.replace( '–', '' ),
			ga: raiz.querySelector( '.rb-jogo-resultado__adversario' ).textContent.replace( '–', '' )
		};
		var equipaAdv = raiz.querySelector( '.rb-jogo-equipa--adversario' );
		if ( equipaAdv && !equipaAdv.querySelector( '.rb-jogo-equipa__simbolo' ) ) {
			equipaAdv.insertBefore( el( 'span', { class: 'rb-jogo-equipa__simbolo rb-jogo-equipa__simbolo--iniciais', 'aria-hidden': 'true', text: iniciais( d.adversario ) } ), equipaAdv.firstChild );
		}
		var epocaEl = raiz.querySelector( '.rb-jogo-pilula--prova em' );
		if ( epocaEl ) {
			epocaEl.textContent = epocaBonita( epocaEl.textContent );
		}

		// o texto da página: linhas automáticas viram dados; as secções da ficha saem (os dados vêm do Cargo)
		var saida = raiz.parentNode;
		var texto = el( 'div', { class: 'rb-jog-bio__texto' } );
		var localidade = '';
		var prolongamento = false;
		var suplentes = [];
		var cobradores = [];
		var notas = [];
		var secao = '';
		var irmaos = [];
		for ( var n = raiz.nextSibling; n; n = n.nextSibling ) {
			irmaos.push( n );
		}
		irmaos.forEach( function ( no ) {
			if ( no.nodeType !== 1 || no.matches( 'link, meta, .mw-empty-elt' ) ) {
				return;
			}
			if ( no.matches( '#toc, .toc' ) ) {
				no.remove(); // o índice automático não faz sentido dentro da crónica
				return;
			}
			var t = no.textContent.trim();
			var m;
			if ( no.matches( '.mw-heading, h2, h3' ) ) {
				secao = t.replace( /\[.*$/, '' ).trim();
				if ( /^(Participantes|Golos|Cartões|Substituições|Notas)/.test( secao ) ) {
					no.remove();
					return;
				}
				secao = '';
			}
			if ( ( m = t.match( /^Localidade:\s*(.+?)\.?$/ ) ) ) {
				localidade = m[ 1 ];
				no.remove();
			} else if ( /^Estado\/notas do resultado:/.test( t ) ) {
				prolongamento = /\b(ap|a\.p\.|prolongamento)\b/i.test( t );
				no.remove();
			} else if ( /^Suplentes não utilizados:/.test( t ) ) {
				suplentes = Array.prototype.slice.call( no.querySelectorAll( 'a' ) );
				no.remove();
			} else if ( /^Penáltis:/.test( t ) ) {
				cobradores = lerPenaltis( t );
				no.remove();
			} else if ( secao === 'Notas' ) {
				notas.push( no );
			} else if ( /^(Participantes|Golos|Cartões|Substituições)/.test( secao ) || no.matches( '.ficha-linha' ) ) {
				no.remove();
			} else {
				texto.appendChild( no );
			}
		} );
		if ( notas.length ) {
			texto.appendChild( el( 'h3', { class: 'rb-jogo-notas', text: 'Notas' } ) );
			notas.forEach( function ( no ) {
				texto.appendChild( no );
			} );
		}

		// estádio com a localidade ("Nacional, Oeiras")
		if ( localidade ) {
			var est = raiz.querySelector( '.rb-jogo-pilula--estadio' );
			var linhaEst = raiz.querySelector( '[data-linha="estadio"] span:last-child' );
			[ est, linhaEst ].forEach( function ( e ) {
				if ( e ) {
					e.textContent += ', ' + localidade;
				}
			} );
		}
		var nota = raiz.querySelector( '.rb-jogo-resultado__nota' );
		if ( prolongamento ) {
			nota.appendChild( el( 'span', { text: 'após prolongamento' } ) );
		}
		if ( d.penaltis ) {
			var p = d.penaltis.split( '-' );
			nota.appendChild( el( 'span', { class: 'rb-jogo-resultado__penaltis' }, [
				document.createTextNode( 'Penáltis ' ),
				el( 'b', { class: 'rb-jogo-resultado__braga', text: p[ 0 ] } ),
				el( 'span', { class: 'rb-jogo-resultado__traco-pequeno', text: '–' } ),
				el( 'b', { class: 'rb-jogo-resultado__adversario', text: p[ 1 ] } )
			] ) );
		}

		// estrutura: à esquerda a crónica, o contexto e, por baixo, a cronologia e o onze lado a lado; lateral à direita
		var lateral = raiz.querySelector( '.rb-jogo-lateral' );
		lateral.classList.add( 'rb-jog-lateral' );
		var principal = el( 'div', { class: 'rb-jog-principal' } );
		var duplo = el( 'div', { class: 'rb-jogo-duplo' } );
		var corpo = el( 'div', { class: 'rb-jog-corpo rb-jogo-corpo' }, [ principal, lateral ] );
		raiz.appendChild( corpo );

		var edicao = el( 'p', { class: 'rb-jogo-cronica__meta', text: 'Artigo de jogo' } );
		var cronica = cartaoCronica( texto, d, edicao );
		cronica.appendChild( cartaoContexto( api, d ) );
		principal.appendChild( cronica );
		principal.appendChild( duplo );
		api.get( {
			action: 'query', titles: mw.config.get( 'wgPageName' ), prop: 'revisions|contributors',
			rvprop: 'timestamp|user', rvlimit: 1, pclimit: 'max', formatversion: 2
		} ).then( function ( r ) {
			var pg = r.query && r.query.pages && r.query.pages[ 0 ];
			var rev = pg && pg.revisions && pg.revisions[ 0 ];
			if ( rev ) {
				var dias = Math.floor( ( Date.now() - new Date( rev.timestamp ).getTime() ) / 86400000 );
				var nc = ( pg.contributors || [] ).length + ( pg.anoncontributors || 0 );
				edicao.textContent = 'Artigo de jogo · Última edição ' + ( dias <= 0 ? 'hoje' : dias === 1 ? 'ontem' : 'há ' + dias + ' dias' ) +
					' por ' + rev.user + ( nc ? ' · ' + nc + ( nc === 1 ? ' contribuidor' : ' contribuidores' ) : '' );
			}
		} );

		var dados = dadosJogo( api, pagina, suplentes.map( nomeSuplente ) ).then( function ( dd ) {
			// marcadores do SC Braga por baixo do nome, no topo
			var porJogador = {};
			var ordem = [];
			dd.golos.slice().sort( function ( a, b ) {
				return valorMinuto( a.minuto ) - valorMinuto( b.minuto );
			} ).forEach( function ( g ) {
				var nome = g.tipo === 'Autogolo' ? 'Autogolo' : g.jogador;
				if ( !porJogador[ nome ] ) {
					porJogador[ nome ] = [];
					ordem.push( nome );
				}
				porJogador[ nome ].push( textoMinuto( g.minuto ) + ( g.tipo === 'Penálti' ? ' (g.p.)' : '' ) );
			} );
			raiz.querySelector( '.rb-jogo-equipa--braga .rb-jogo-equipa__golos' ).textContent = ordem.map( function ( nome ) {
				return nome + ' ' + porJogador[ nome ].filter( Boolean ).join( ', ' );
			} ).join( ' · ' );

			[ cartaoCronologia( d, dd, prolongamento ), cartaoOnze( d, dd, suplentes, formacao ) ].forEach( function ( c ) {
				if ( c ) {
					duplo.appendChild( c );
				}
			} );
			var penaltis = cartaoPenaltis( d, cobradores );
			if ( penaltis ) {
				principal.insertBefore( penaltis, duplo );
			}
		} );
		var relacionados = jogosRelacionados( api, d ).then( function ( rel ) {
			var vizinhos = cartaoVizinhos( rel );
			if ( vizinhos ) {
				lateral.insertBefore( vizinhos, lateral.querySelector( '.rb-jog-contribuir' ) );
			}
		} );
		lateral.appendChild( cartaoUltimaEdicao( api ) );
		return Promise.all( [ dados, relacionados ] );
	}

	/* ------------------------------------------------------------------
	   21. Histórico de edições (?action=history)
	   Cabeçalho como o da pesquisa e cada edição numa linha: autor, hora,
	   resumo, variação de tamanho e ações (ver alterações, comparar com
	   a versão atual, desfazer). As caixas de seleção para comparar duas
	   versões continuam a funcionar.
	   ------------------------------------------------------------------ */
	function arrumarRevisao( li ) {
		var radios = Array.prototype.slice.call( li.querySelectorAll( 'input[type="radio"]' ) );
		var hora = li.querySelector( '.mw-changeslist-time' );
		var data = li.querySelector( '.mw-changeslist-date' );
		var autor = li.querySelector( '.history-user .mw-userlink' );
		var menor = li.querySelector( 'abbr.minoredit' );
		var tamanho = li.querySelector( '.mw-plusminus-pos, .mw-plusminus-neg, .mw-plusminus-null' );
		var comentario = li.querySelector( '.comment' );
		var anterior = li.querySelector( 'a.mw-history-histlinks-previous' );
		var atual = li.querySelector( 'a.mw-history-histlinks-current' );
		var desfazer = li.querySelector( '.mw-history-undo a' );
		var etiquetas = li.querySelector( '.mw-tag-markers' );

		var nome = autor ? autor.textContent.trim() : '?';
		var resumo = comentario ? comentario.textContent.trim() : '';
		// alguns temas mostram o resumo entre parênteses: tiram-se só os de fora, se os houver
		if ( /^\(.*\)$/.test( resumo ) && ( resumo.slice( 1, -1 ).split( '(' ).length === resumo.slice( 1, -1 ).split( ')' ).length ) ) {
			resumo = resumo.slice( 1, -1 );
		}
		var quando = ( hora ? hora.textContent : data ? data.textContent : '' ).replace( /min$/, '' );
		var cabeca = el( 'div', { class: 'rb-hist__cabeca' }, [
			autor ? el( 'a', { href: autor.href, class: 'rb-hist__autor', text: nome } ) : el( 'span', { class: 'rb-hist__autor', text: nome } ),
			data && data.tagName === 'A' ? el( 'a', { href: data.href, class: 'rb-hist__hora', title: 'Ver esta versão', text: quando } ) : el( 'span', { class: 'rb-hist__hora', text: quando } )
		] );
		if ( menor ) {
			cabeca.appendChild( el( 'span', { class: 'rb-hist__selo', text: 'Edição menor' } ) );
		}
		if ( etiquetas ) {
			cabeca.appendChild( etiquetas );
		}
		var acoes = el( 'div', { class: 'rb-hist__acoes' } );
		[ [ anterior, 'Ver alterações' ], [ atual, 'Comparar com a atual' ], [ desfazer, 'Desfazer' ] ].forEach( function ( a ) {
			if ( a[ 0 ] ) {
				acoes.appendChild( el( 'a', { href: a[ 0 ].href, text: a[ 1 ] } ) );
			}
		} );
		var variacao = tamanho ? tamanho.textContent.replace( /[()\s]/g, '' ) : '';
		li.innerHTML = '';
		li.appendChild( el( 'div', { class: 'rb-hist__escolha' }, radios ) );
		li.appendChild( el( 'span', { class: 'rb-hist__avatar', 'aria-hidden': 'true', text: nome.charAt( 0 ).toUpperCase() } ) );
		li.appendChild( el( 'div', { class: 'rb-hist__texto' }, [
			cabeca,
			el( 'div', { class: 'rb-hist__resumo' + ( resumo ? '' : ' rb-hist__resumo--vazio' ), text: resumo || 'Sem resumo da edição' } ),
			acoes
		] ) );
		li.appendChild( el( 'span', {
			class: 'rb-hist__tamanho' + ( tamanho && tamanho.classList.contains( 'mw-plusminus-pos' ) ? ' rb-hist__tamanho--mais' : tamanho && tamanho.classList.contains( 'mw-plusminus-neg' ) ? ' rb-hist__tamanho--menos' : '' ),
			title: 'Variação do tamanho da página (bytes)',
			text: variacao || '0'
		} ) );
	}

	function melhorarHistorico() {
		var seccao = document.querySelector( '#pagehistory' );
		var conteudo = document.querySelector( '#mw-content-text' );
		if ( mw.config.get( 'wgAction' ) !== 'history' || !seccao || !conteudo ) {
			return;
		}
		document.body.classList.add( 'rb-historico' );
		var pagina = mw.config.get( 'wgPageName' );
		var revisoes = seccao.querySelectorAll( 'li[data-mw-revid]' );
		var autores = {};
		revisoes.forEach( function ( li ) {
			var a = li.querySelector( '.history-user .mw-userlink' );
			if ( a ) {
				autores[ a.textContent.trim() ] = true;
			}
			arrumarRevisao( li );
		} );
		var n = revisoes.length;
		var nAutores = Object.keys( autores ).length;
		conteudo.insertBefore( el( 'div', { class: 'rb-pesq-topo rb-hist-topo' }, [
			el( 'div', { class: 'rb-pp-rotulo', text: 'Histórico de edições' } ),
			el( 'h1', { class: 'rb-pesq-topo__titulo' }, [ el( 'a', { href: mw.util.getUrl( pagina ), text: pagina.replace( /_/g, ' ' ) } ) ] ),
			el( 'p', { class: 'rb-pesq-total', text: n + ( n === 1 ? ' edição' : ' edições' ) + ' nesta lista · ' + nAutores + ( nAutores === 1 ? ' autor' : ' autores' ) } ),
			el( 'span', { class: 'rb-pp-link' }, [ el( 'a', { href: mw.util.getUrl( pagina ), text: 'Voltar à página' } ) ] )
		] ), conteudo.firstChild );
	}

	/* ------------------------------------------------------------------
	   22. Página da modalidade (Infobox Modalidade)
	   A predefinição desenha o topo e a ficha; aqui junta-se o resto,
	   calculado a partir dos jogos, jogadores e treinadores do wiki (que,
	   por agora, só existem para o futebol):
	   - barra de números e troféus no topo, como na página do jogador;
	   - separadores: Introdução (texto escrito a partir dos dados e a
	     história da página), Jogos marcantes, Época a época, Lendas,
	     Treinadores e Estádios;
	   - lateral: ficha, contribuir e última edição.
	   ------------------------------------------------------------------ */
	var PROVAS_EUROPEIAS = [ 'Liga dos Campeões', 'Liga Europa', 'Taça UEFA', 'Taça das Taças', 'Liga Conferência', 'Taça Intertoto' ];
	// ordem das fases, da primeira à final (para saber até onde se chegou na Europa)
	var FASES = [ 'Pré-eliminatória', 'Primeira pré-eliminatória', 'Segunda pré-eliminatória', 'Terceira pré-eliminatória', 'Play-off',
		'Fase de grupos', 'Fase de liga', 'Dezasseis avos de final', 'Oitavos de final', 'Quartos de final', 'Meias-finais', 'Final' ];

	// "Futebol" → "Fute" + "bol" em itálico (como no topo do jogador)
	function nomeComDestaque( alvo, nome ) {
		alvo.textContent = '';
		var partes = nome.split( ' ' );
		if ( partes.length > 1 ) {
			alvo.appendChild( document.createTextNode( partes.slice( 0, -1 ).join( ' ' ) + ' ' ) );
			alvo.appendChild( el( 'em', { text: partes[ partes.length - 1 ] } ) );
		} else if ( nome.length > 5 ) {
			alvo.appendChild( document.createTextNode( nome.slice( 0, -3 ) ) );
			alvo.appendChild( el( 'em', { text: nome.slice( -3 ) } ) );
		} else {
			alvo.textContent = nome;
		}
	}

	function dadosModalidade( api ) {
		return $.when(
			cargo( api, {
				tables: 'Jogos',
				fields: 'epoca,competicao,COUNT(*)=jogos,SUM(resultado="Vitória")=v,SUM(resultado="Empate")=e,SUM(resultado="Derrota")=d,SUM(golos_braga)=gm,SUM(golos_adversario)=gs',
				where: 'tipo="Oficial"',
				group_by: 'epoca,competicao',
				limit: 2000
			} ),
			cargo( api, { tables: 'Jogos', fields: 'epoca,treinador,COUNT(*)=n', where: 'treinador<>""', group_by: 'epoca,treinador', limit: 2000 } ),
			cargo( api, {
				tables: 'Jogos',
				fields: 'epoca,competicao,fase',
				where: 'competicao IN (' + PROVAS_EUROPEIAS.map( entreAspas ).join( ',' ) + ')',
				group_by: 'epoca,competicao,fase',
				limit: 1000
			} ),
			cargo( api, { tables: 'Jogadores', fields: 'titulos__full=titulos', where: 'titulos__full<>""', group_by: 'titulos__full', limit: 3000 } ),
			cargo( api, {
				tables: 'Jogos',
				fields: '_pageName=pagina,data,epoca,competicao,fase,adversario,local,golos_braga=gb,golos_adversario=ga,penaltis,resultado',
				where: 'fase LIKE "Final%"',
				order_by: 'data DESC',
				limit: 60
			} ),
			cargo( api, { tables: 'Jogadores', fields: '_pageName=pagina,foto,posicao,jogos,golos,epocas', order_by: 'jogos DESC', limit: 3 } ),
			cargo( api, { tables: 'Jogadores', fields: '_pageName=pagina,foto,posicao,jogos,golos,epocas', order_by: 'golos DESC', limit: 3 } ),
			cargo( api, {
				tables: 'Jogos',
				fields: 'treinador=pagina,COUNT(*)=jogos,SUM(resultado="Vitória")=vitorias,MIN(epoca)=de,MAX(epoca)=ate',
				where: 'treinador<>"" AND tipo="Oficial"',
				group_by: 'treinador',
				order_by: 'jogos DESC',
				limit: 6
			} ),
			cargo( api, {
				tables: 'Jogos',
				fields: 'estadio,COUNT(*)=n,MIN(data)=de,MAX(data)=ate',
				where: 'local="Casa" AND estadio<>""',
				group_by: 'estadio',
				order_by: 'n DESC',
				limit: 4
			} )
		).then( function ( porProva, treinadores, europa, titulos, finais, maisJogos, maisGolos, treinadoresTop, estadios ) {
			// fotos dos treinadores com mais jogos
			var fotos = treinadoresTop.length ? cargo( api, {
				tables: 'Treinadores',
				fields: '_pageName=pagina,foto',
				where: '_pageName IN (' + treinadoresTop.map( function ( t ) {
					return entreAspas( t.pagina );
				} ).join( ',' ) + ')',
				limit: 10
			} ) : $.Deferred().resolve( [] ).promise();
			return fotos.then( function ( lista ) {
				var porNome = {};
				lista.forEach( function ( f ) {
					porNome[ f.pagina ] = f.foto;
				} );
				treinadoresTop.forEach( function ( t ) {
					t.foto = porNome[ t.pagina ] || '';
				} );
				return [ porProva, treinadores, europa, titulos, finais, maisJogos, maisGolos, treinadoresTop, estadios ];
			} );
		} ).then( function ( r ) {
			var porProva = r[ 0 ], treinadores = r[ 1 ], europa = r[ 2 ], titulos = r[ 3 ], finais = r[ 4 ],
				maisJogos = r[ 5 ], maisGolos = r[ 6 ], treinadoresTop = r[ 7 ], estadios = r[ 8 ];
			// palmarés: títulos registados nas fichas dos jogadores, sem repetidos ("Taça da Liga 2019-20")
			var vistos = {};
			var palmares = {};
			titulos.forEach( function ( j ) {
				lerTitulos( j.titulos ).forEach( function ( t ) {
					var chave = t.prova + '|' + t.epoca;
					if ( t.epoca && !vistos[ chave ] ) {
						vistos[ chave ] = true;
						( palmares[ t.prova ] = palmares[ t.prova ] || [] ).push( t.epoca );
					}
				} );
			} );
			return {
				porProva: porProva, treinadores: treinadores, europa: europa, palmares: palmares, finais: finais,
				maisJogos: maisJogos, maisGolos: maisGolos, treinadoresTop: treinadoresTop, estadios: estadios
			};
		} );
	}

	// uma linha por época: divisão, registo V-E-D, títulos, Europa e treinadores
	function epocasDaModalidade( d ) {
		var epocas = {};
		function epoca( e ) {
			return ( epocas[ e ] = epocas[ e ] || { epoca: e, jogos: 0, v: 0, e: 0, d: 0, gm: 0, gs: 0, divisao: '', titulos: [], europa: '', treinadores: [] } );
		}
		d.porProva.forEach( function ( r ) {
			if ( !r.epoca ) {
				return;
			}
			var x = epoca( r.epoca );
			[ 'jogos', 'v', 'e', 'd', 'gm', 'gs' ].forEach( function ( k ) {
				x[ k ] += Number( r[ k ] ) || 0;
			} );
			if ( /Divisão|^Campeonato/.test( r.competicao ) && !x.divisao ) {
				x.divisao = r.competicao;
			}
		} );
		Object.keys( d.palmares ).forEach( function ( prova ) {
			d.palmares[ prova ].forEach( function ( e ) {
				epoca( e ).titulos.push( prova );
			} );
		} );
		// até onde se chegou na Europa: a fase mais adiantada de cada época
		d.europa.forEach( function ( r ) {
			var x = epoca( r.epoca );
			var fase = ( r.fase || '' ).replace( /,.*$/, '' );
			var atual = x.europa ? FASES.indexOf( x.europa.split( ' · ' )[ 1 ] ) : -2;
			if ( FASES.indexOf( fase ) > atual ) {
				x.europa = r.competicao + ' · ' + fase;
			}
		} );
		d.treinadores.forEach( function ( r ) {
			epoca( r.epoca ).treinadores.push( r.treinador );
		} );
		return Object.keys( epocas ).sort().reverse().map( function ( k ) {
			return epocas[ k ];
		} );
	}

	function seccaoModalidade( id, rotulo, titulo, extra ) {
		var s = cartaoJogador( rotulo, titulo, extra );
		s.id = id;
		return s;
	}

	// taças desenhadas (douradas), um feitio por prova, enquanto não houver fotografia;
	// com o ficheiro "Troféu <prova>.png" no wiki (por exemplo "Troféu Taça de Portugal.png"), usa-se a fotografia
	var FEITIOS_TROFEU = {
		// taça grande com asas largas
		taca: '<path fill="__G__" d="M30 16h60v30c0 24-13 38-30 40-17-2-30-16-30-40z"/><path fill="none" stroke="__G__" stroke-width="6" stroke-linecap="round" d="M31 24C9 24 8 60 36 66M89 24c22 0 23 36-5 42"/>' +
			'<rect fill="__G__" x="55" y="86" width="10" height="14"/><ellipse fill="__G__" cx="60" cy="102" rx="15" ry="5"/><path fill="__G__" d="M40 108h40l4 16H36z"/>',
		// taça alta e estreita
		alta: '<path fill="__G__" d="M42 6h36v46c0 18-8 30-18 32-10-2-18-14-18-32z"/><path fill="none" stroke="__G__" stroke-width="6" stroke-linecap="round" d="M43 16c-14 2-14 26 1 32M77 16c14 2 14 26-1 32"/>' +
			'<rect fill="__G__" x="56" y="84" width="8" height="18"/><ellipse fill="__G__" cx="60" cy="104" rx="12" ry="4"/><path fill="__G__" d="M42 108h36l4 16H38z"/>',
		// taça com tampa
		tampa: '<path fill="__G__" d="M34 14q26-20 52 0z"/><circle fill="__G__" cx="60" cy="2" r="5"/><path fill="__G__" d="M32 18h56v28c0 24-12 38-28 40-16-2-28-16-28-40z"/>' +
			'<path fill="none" stroke="__G__" stroke-width="6" stroke-linecap="round" d="M33 26C14 28 14 56 38 62M87 26c19 2 19 30-5 36"/><rect fill="__G__" x="55" y="86" width="10" height="14"/><path fill="__G__" d="M40 104h40l4 20H36z"/>',
		// placa num suporte
		placa: '<circle fill="__G__" cx="60" cy="50" r="38"/><circle fill="none" stroke="#9c6a10" stroke-width="2.5" opacity=".55" cx="60" cy="50" r="28"/><path fill="none" stroke="#9c6a10" stroke-width="2.5" opacity=".55" d="M60 32l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1z"/>' +
			'<rect fill="__G__" x="55" y="86" width="10" height="16"/><path fill="__G__" d="M40 104h40l4 20H36z"/>'
	};
	var idTrofeu = 0;

	function desenhoTrofeu( prova ) {
		var feitio = /Supertaça/.test( prova ) ? 'tampa' : /Liga/.test( prova ) ? 'alta' : /Intertoto|Taça das Taças/.test( prova ) ? 'placa' : 'taca';
		var id = 'rb-ouro-' + ( ++idTrofeu );
		var caixa = el( 'span', { class: 'rb-mod-trofeu__imagem', 'aria-hidden': 'true' } );
		caixa.innerHTML = '<svg viewBox="0 -6 120 140" xmlns="http://www.w3.org/2000/svg">' +
			'<defs><linearGradient id="' + id + '" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#fdf0bf"/><stop offset=".45" stop-color="#e6b847"/><stop offset="1" stop-color="#9c6a10"/></linearGradient></defs>' +
			FEITIOS_TROFEU[ feitio ].replace( /__G__/g, 'url(#' + id + ')' ) +
			'<rect x="30" y="124" width="60" height="10" rx="2" fill="#2a1712"/></svg>';
		return caixa;
	}

	function cartaoFinais( finais ) {
		var s = el( 'section', { class: 'rb-mod-seccao rb-jog-jogos', id: 'jogos' }, [
			el( 'div', { class: 'rb-jog-jogos__cabecalho' }, [ el( 'div', {}, [
				el( 'div', { class: 'rb-pp-rotulo', text: 'Jogos marcantes' } ),
				el( 'h2', { class: 'rb-jog-cartao__titulo', text: 'As finais' } )
			] ) ] )
		] );
		if ( !finais.length ) {
			s.appendChild( el( 'p', { class: 'rb-jog-vazio', text: 'Ainda não há finais registadas.' } ) );
			return s;
		}
		var grelha = el( 'div', { class: 'rb-jog-jogos__grelha' } );
		finais.slice( 0, 6 ).forEach( function ( j ) {
			grelha.appendChild( el( 'a', { class: 'rb-jog-jogo', href: mw.util.getUrl( j.pagina ) }, [
				el( 'span', { class: 'rb-jog-jogo__prova', text: j.competicao + ' · ' + j.fase + ' · ' + ( j.data || '' ).slice( 0, 4 ) } ),
				el( 'b', { text: placar( j ) } ),
				el( 'span', { class: 'rb-jog-jogo__data', text: textoResultado( j ) } )
			] ) );
		} );
		s.appendChild( grelha );
		return s;
	}

	function cartaoEpocas( epocas ) {
		var marcantes = epocas.filter( function ( e ) {
			return e.titulos.length || /Final|Meias/.test( e.europa );
		} );
		var filtros = el( 'div', { class: 'rb-jog-filtros', role: 'tablist' } );
		var s = seccaoModalidade( 'epocas', 'Arquivo', 'Época a época', filtros );
		var caixa = el( 'div' );
		function mostrar( lista, botao ) {
			filtros.querySelectorAll( 'button' ).forEach( function ( b ) {
				b.setAttribute( 'aria-selected', b === botao ? 'true' : 'false' );
			} );
			caixa.innerHTML = '';
			caixa.appendChild( tabela( [ 'Época', 'Divisão', 'J', 'V-E-D', 'Golos', 'Títulos', 'Europa', 'Treinador' ], lista.map( function ( e ) {
				return linha( [
					ligacaoPagina( 'Época ' + e.epoca, epocaBonita( e.epoca ) ),
					e.divisao, e.jogos, e.v + '-' + e.e + '-' + e.d, e.gm + '–' + e.gs,
					e.titulos.join( ', ' ), e.europa,
					e.treinadores.length ? e.treinadores.slice( 0, 2 ).join( ', ' ) + ( e.treinadores.length > 2 ? ' e outros' : '' ) : ''
				] );
			} ), 'rb-mod-tabela' ) );
		}
		[ [ 'Épocas marcantes', marcantes.length ? marcantes : epocas.slice( 0, 10 ) ], [ 'Todas (' + epocas.length + ')', epocas ] ].forEach( function ( f, i ) {
			var b = el( 'button', { type: 'button', class: 'rb-filtro', role: 'tab', text: f[ 0 ] } );
			b.addEventListener( 'click', function () {
				mostrar( f[ 1 ], b );
			} );
			filtros.appendChild( b );
			if ( i === 0 ) {
				mostrar( f[ 1 ], b );
			}
		} );
		s.appendChild( caixa );
		s.appendChild( el( 'p', { class: 'rb-jog-nota', text: 'Jogos oficiais registados no wiki. Títulos conforme as fichas dos jogadores.' } ) );
		return s;
	}

	function cartaoLendas( api, d ) {
		// as lendas são as figuras marcadas (figura=true); sem nenhuma marcada,
		// três recordes: mais jogos, melhor marcador e o seguinte com mais jogos
		var lista = [];
		var vistos = {};
		function juntar( j, recorde, lugar ) {
			if ( j && !vistos[ j.pagina ] && lista.length < 3 ) {
				vistos[ j.pagina ] = true;
				lista.push( { j: j, recorde: recorde, lugar: lugar || 0 } );
			}
		}
		juntar( d.maisJogos[ 0 ], 'jogos' );
		d.maisGolos.forEach( function ( j, i ) {
			juntar( j, 'golos', i );
		} );
		d.maisJogos.forEach( function ( j ) {
			juntar( j, 'jogos' );
		} );
		var s = el( 'section', { class: 'rb-mod-seccao', id: 'lendas' }, [
			el( 'div', { class: 'rb-jog-jogos__cabecalho' }, [
				el( 'div', {}, [
					el( 'div', { class: 'rb-pp-rotulo', text: 'Lendas' } ),
					el( 'h2', { class: 'rb-jog-cartao__titulo', text: 'Os nomes dos recordes' } )
				] ),
				el( 'span', { class: 'rb-pp-link' }, [ el( 'a', { href: mw.util.getUrl( RB.menu[ 1 ].pagina ), text: 'Todos os jogadores' } ) ] )
			] )
		] );
		var grelha = el( 'div', { class: 'rb-pp-figuras rb-mod-lendas' } );
		membrosFiguras( api ).then( function ( marcadas ) {
			if ( !marcadas.length ) {
				return;
			}
			cargo( api, {
				tables: 'Jogadores',
				fields: '_pageName=pagina,foto,posicao,jogos,golos,epocas',
				where: '_pageName IN (' + marcadas.map( entreAspas ).join( ',' ) + ')',
				order_by: 'jogos DESC',
				limit: 60
			} ).then( function ( figuras ) {
				if ( !figuras.length ) {
					return;
				}
				s.querySelector( '.rb-jog-cartao__titulo' ).textContent = 'As figuras do clube';
				grelha.innerHTML = '';
				figuras.forEach( function ( j ) {
					grelha.appendChild( cartaoFigura( {
						pagina: j.pagina,
						foto: j.foto,
						numero: j.jogos,
						unidade: 'jogos',
						etiqueta: 'Figura',
						info: [ j.posicao, textoGolos( Number( j.golos ) || 0 ), intervaloEpocas( j.epocas ) ].filter( Boolean ).join( ' · ' )
					} ) );
				} );
			} );
		} );
		lista.forEach( function ( item ) {
			var j = item.j;
			var golos = item.recorde === 'golos';
			grelha.appendChild( cartaoFigura( {
				pagina: j.pagina,
				foto: j.foto,
				numero: golos ? j.golos : j.jogos,
				unidade: golos ? 'golos' : 'jogos',
				etiqueta: golos ? ( item.lugar ? ( item.lugar + 1 ) + '.º melhor marcador' : 'Melhor marcador' ) :
					( d.maisGolos[ 0 ] && d.maisGolos[ 0 ].pagina === j.pagina ? 'Mais jogos e golos' : 'Mais jogos' ),
				info: [ j.posicao, golos ? textoJogos( Number( j.jogos ) || 0 ) : textoGolos( Number( j.golos ) || 0 ), intervaloEpocas( j.epocas ) ].filter( Boolean ).join( ' · ' )
			} ) );
		} );
		s.appendChild( grelha );
		return s;
	}

	function cartaoTreinadores( lista ) {
		var s = seccaoModalidade( 'treinadores', 'Treinadores', 'Mais jogos no banco' );
		if ( !lista.length ) {
			s.appendChild( el( 'p', { class: 'rb-jog-vazio', text: 'Ainda não há treinadores registados.' } ) );
			return s;
		}
		var grelha = el( 'div', { class: 'rb-mod-treinadores' } );
		lista.forEach( function ( t ) {
			grelha.appendChild( el( 'a', { class: 'rb-mod-treinador', href: mw.util.getUrl( t.pagina ) }, [
				fotoPessoa( t.foto, 'rb-jogo-mini' ),
				el( 'span', {}, [
					el( 'b', { text: t.pagina } ),
					el( 'small', { text: [
						textoJogos( Number( t.jogos ) ),
						Number( t.vitorias ) + ( Number( t.vitorias ) === 1 ? ' vitória' : ' vitórias' ),
						t.de === t.ate ? epocaBonita( t.de ) : epocaBonita( t.de ) + ' a ' + epocaBonita( t.ate )
					].join( ' · ' ) } )
				] )
			] ) );
		} );
		s.appendChild( grelha );
		return s;
	}

	// fotografia de um estádio: o primeiro ficheiro do wiki cujo nome tenha o nome do estádio
	// fotografias de estádios: os ficheiros cujo nome começa por "Estádio" ou "Estadio"
	// (lista direta dos ficheiros, que vê logo os acabados de carregar)
	var fotosDeEstadios = null;
	function listaFotosEstadios( api ) {
		if ( !fotosDeEstadios ) {
			fotosDeEstadios = $.when.apply( $, [ 'Estádio', 'Estadio' ].map( function ( prefixo ) {
				return api.get( { action: 'query', generator: 'allimages', gaiprefix: prefixo, gailimit: 100, prop: 'imageinfo', iiprop: 'url', iiurlwidth: 600, formatversion: 2 } ).then( function ( r ) {
					return r.query && r.query.pages || [];
				}, function () {
					return [];
				} );
			} ) ).then( function ( a, b ) {
				return ( a || [] ).concat( b || [] );
			} );
		}
		return fotosDeEstadios;
	}

	// procura a fotografia de um estádio pelo nome, sem acentos ("Estádio 1.º Maio.jpg")
	function fotoEstadio( api, nome, caixa ) {
		var semAcentos = function ( s ) {
			return s.normalize( 'NFD' ).replace( /[\u0300-\u036f]/g, '' ).replace( /_/g, ' ' ).toLowerCase();
		};
		var curto = semAcentos( nome.replace( /^Est[aá]dio\s+/i, '' ) );
		listaFotosEstadios( api ).then( function ( paginas ) {
			var foto = paginas.filter( function ( p ) {
				var titulo = semAcentos( p.title.replace( /^[^:]+:/, '' ).replace( /\.[a-z]+$/i, '' ) ).replace( /^estadio\s+/, '' );
				return p.imageinfo && ( titulo === curto || titulo.indexOf( curto + ' ' ) === 0 );   // "Municipal" → "Estadio Municipal de Braga"
			} )[ 0 ];
			if ( foto ) {
				caixa.innerHTML = '';
				caixa.classList.remove( 'rb-mod-estadio__foto--vazia' );
				caixa.appendChild( el( 'img', { src: foto.imageinfo[ 0 ].thumburl || foto.imageinfo[ 0 ].url, alt: '' } ) );
			}
		} );
	}

	function cartaoEstadios( api, estadios ) {
		var s = seccaoModalidade( 'estadios', 'Estádios', 'As casas dos Guerreiros' );
		if ( !estadios.length ) {
			s.appendChild( el( 'p', { class: 'rb-jog-vazio', text: 'Ainda não há estádios registados.' } ) );
			return s;
		}
		var lista = el( 'div', { class: 'rb-mod-estadios' } );
		// do mais recente (último jogo lá) para o mais antigo
		estadios.slice().sort( function ( a, b ) {
			return ( b.ate || '' ).localeCompare( a.ate || '' );
		} ).forEach( function ( e ) {
			var de = ( e.de || '' ).slice( 0, 4 );
			var ate = ( e.ate || '' ).slice( 0, 4 );
			var nome = /^Estádio/.test( e.estadio ) ? e.estadio : 'Estádio ' + e.estadio;
			var foto = el( 'div', { class: 'rb-mod-estadio__foto rb-mod-estadio__foto--vazia' }, [ el( 'span', { text: 'Sem fotografia' } ) ] );
			lista.appendChild( el( 'div', { class: 'rb-mod-estadio' }, [
				foto,
				el( 'div', { class: 'rb-mod-estadio__texto' }, [
					el( 'b', { text: nome } ),
					el( 'span', { text: ( de === ate ? de : de + '–' + ate ) } ),
					el( 'small', { text: textoJogos( Number( e.n ) ) + ' em casa' } )
				] )
			] ) );
			fotoEstadio( api, e.estadio, foto );
		} );
		s.appendChild( lista );
		return s;
	}

	// introdução escrita a partir dos dados: épocas, títulos, recordes, estádio e Europa
	function introducaoModalidade( nome, d, epocas ) {
		var frases = [];
		var jogos = epocas.reduce( function ( s, e ) {
			return s + e.jogos;
		}, 0 );
		var naPrimeira = epocas.filter( function ( e ) {
			return e.divisao === 'I Divisão';
		} ).length;
		if ( epocas.length ) {
			frases.push( 'O ' + nome.toLowerCase() + ' do SC Braga tem ' + epocas.length + ' épocas e ' + jogos.toLocaleString( 'pt-PT' ) +
				' jogos oficiais registados no wiki, desde ' + epocaBonita( epocas[ epocas.length - 1 ].epoca ) + '.' +
				( naPrimeira ? ' Dessas épocas, ' + naPrimeira + ' foram na I Divisão.' : '' ) );
		}
		var provas = Object.keys( d.palmares ).sort( function ( a, b ) {
			return d.palmares[ b ].length - d.palmares[ a ].length;
		} );
		if ( provas.length ) {
			var total = provas.reduce( function ( s, p ) {
				return s + d.palmares[ p ].length;
			}, 0 );
			frases.push( 'Conquistou ' + total + ( total === 1 ? ' título: ' : ' títulos: ' ) + provas.map( function ( p ) {
				var anos = d.palmares[ p ].slice().sort().map( function ( e ) {
					return String( Number( e.slice( 0, 4 ) ) + 1 );
				} );
				return ( anos.length > 1 ? anos.length + ' × ' : '' ) + p + ' (' + anos.join( ', ' ) + ')';
			} ).join( ', ' ) + '.' );
		}
		// a melhor campanha europeia: a fase mais avançada a que chegou
		var melhor = null;
		epocas.forEach( function ( e ) {
			if ( !e.europa ) {
				return;
			}
			var partes = e.europa.split( ' · ' );
			var lugar = FASES.indexOf( partes[ 1 ] );
			if ( lugar >= 0 && ( !melhor || lugar > melhor.lugar ) ) {
				melhor = { lugar: lugar, prova: partes[ 0 ], fase: partes[ 1 ], epoca: e.epoca };
			}
		} );
		if ( melhor ) {
			frases.push( 'Na Europa, foi mais longe em ' + epocaBonita( melhor.epoca ) + ', ' +
				( melhor.fase === 'Final' ? 'quando chegou à final da ' : 'nos ' + melhor.fase.toLowerCase() + ' da ' ) + melhor.prova + '.' );
		}
		var recordes = [];
		var j1 = d.maisJogos[ 0 ], g1 = d.maisGolos[ 0 ];
		if ( j1 && g1 && j1.pagina === g1.pagina ) {
			recordes.push( j1.pagina + ' é o jogador com mais jogos (' + j1.jogos + ') e o melhor marcador (' + g1.golos + ' golos)' );
		} else {
			if ( j1 ) {
				recordes.push( j1.pagina + ' é o jogador com mais jogos (' + j1.jogos + ')' );
			}
			if ( g1 ) {
				recordes.push( g1.pagina + ' o melhor marcador (' + g1.golos + ' golos)' );
			}
		}
		if ( d.treinadoresTop[ 0 ] ) {
			recordes.push( d.treinadoresTop[ 0 ].pagina + ' o treinador com mais jogos no banco (' + d.treinadoresTop[ 0 ].jogos + ')' );
		}
		if ( recordes.length ) {
			frases.push( recordes.join( '; ' ).replace( /; ([^;]*)$/, '; e $1' ) + '.' );
		}
		var casa = d.estadios.slice().sort( function ( a, b ) {
			return ( a.ate || '' ) < ( b.ate || '' ) ? 1 : -1;
		} )[ 0 ];
		if ( casa ) {
			frases.push( 'Os jogos em casa disputam-se no ' + ( /^Estádio/.test( casa.estadio ) ? casa.estadio : 'Estádio ' + casa.estadio ) +
				( casa.de ? ', onde joga desde ' + String( casa.de ).slice( 0, 4 ) : '' ) + '.' );
		}
		return frases;
	}

	// artigos certos para cada modalidade ("o boxe", "a natação", "os desportos motorizados")
	var FEMININAS = [ 'Natação', 'Ginástica', 'Pesca', 'Esgrima' ];
	function artigosModalidade( nome ) {
		if ( /^(Desportos |E-sports)/.test( nome ) ) {
			return { o: 'Os', de: 'dos' };
		}
		return FEMININAS.indexOf( nome ) >= 0 ? { o: 'A', de: 'da' } : { o: 'O', de: 'do' };
	}

	function criarPaginaModalidade( api ) {
		var raiz = document.querySelector( '.rb-mod' );
		if ( !raiz ) {
			return Promise.resolve();
		}
		var nome = raiz.dataset.nome || mw.config.get( 'wgTitle' );
		nomeComDestaque( raiz.querySelector( '.rb-mod-hero__nome' ), nome );

		// separadores, como na página do jogador: cada parte é uma "página" dentro da página
		var separadores = el( 'nav', { class: 'rb-jog-separadores', 'aria-label': 'Secções da página' } );
		var principal = el( 'div', { class: 'rb-jog-principal' } );
		var lateral = raiz.querySelector( '.rb-mod-lateral' );
		lateral.classList.add( 'rb-jog-lateral' );
		// só o futebol tem jogos, épocas e atletas no wiki: nas outras modalidades fica a introdução
		var SECCOES = nome === 'Futebol' ?
			[ [ 'introducao', 'Introdução' ], [ 'jogos', 'Jogos marcantes' ], [ 'epocas', 'Época a época' ], [ 'lendas', 'Lendas' ], [ 'treinadores', 'Treinadores' ], [ 'estadios', 'Estádios' ] ] :
			[ [ 'introducao', 'Introdução' ] ];
		var paineis = {};
		var botoes = {};
		SECCOES.forEach( function ( s ) {
			paineis[ s[ 0 ] ] = el( 'div', { class: 'rb-jog-painel', 'data-painel': s[ 0 ] } );
			principal.appendChild( paineis[ s[ 0 ] ] );
		} );
		var corpo = el( 'div', { class: 'rb-jog-corpo' }, [ principal, lateral ] );
		function abrir( k ) {
			SECCOES.forEach( function ( s ) {
				paineis[ s[ 0 ] ].hidden = s[ 0 ] !== k;
				botoes[ s[ 0 ] ].setAttribute( 'aria-current', s[ 0 ] === k ? 'page' : 'false' );
			} );
			corpo.dataset.separador = k;
			if ( history.replaceState ) {
				history.replaceState( null, '', k === 'introducao' ? location.pathname + location.search : '#' + k );
			}
		}
		SECCOES.forEach( function ( s ) {
			var a = el( 'a', { href: '#' + s[ 0 ], text: s[ 1 ] } );
			a.addEventListener( 'click', function ( e ) {
				e.preventDefault();
				abrir( s[ 0 ] );
			} );
			botoes[ s[ 0 ] ] = a;
			separadores.appendChild( a );
		} );
		// editar a página, encostado à direita da barra
		separadores.appendChild( botaoEditar( 'Modalidade' ) );
		raiz.appendChild( separadores );
		raiz.appendChild( corpo );
		var pedido = location.hash.slice( 1 );
		abrir( paineis[ pedido ] ? pedido : 'introducao' );
		var art = artigosModalidade( nome );
		lateral.appendChild( cartaoContribuir( 'Tem fotografias, bilhetes ou recortes ' + art.de + ' ' + nome.toLowerCase() + ' do SC Braga?' ) );
		lateral.appendChild( cartaoUltimaEdicao( api ) );

		// texto escrito na página (se houver): é a história, dentro da introdução
		var texto = el( 'div', { class: 'rb-jog-bio__texto' } );
		for ( var n = raiz.nextSibling; n; ) {
			var seguinte = n.nextSibling;
			if ( n.nodeType === 1 && !n.matches( 'link, meta, .mw-empty-elt, #toc, .toc' ) ) {
				texto.appendChild( n );
			}
			n = seguinte;
		}
		var introducao = cartaoJogador( 'Introdução', art.o + ' ' + nome.toLowerCase() + ' do SC Braga' );
		introducao.classList.add( 'rb-mod-intro' );
		paineis.introducao.appendChild( introducao );
		if ( texto.textContent.trim() ) {
			var historia = cartaoJogador( 'História', 'Contada pelos adeptos' );
			historia.appendChild( texto );
			paineis.introducao.appendChild( historia );
		}

		if ( nome !== 'Futebol' ) {
			introducao.appendChild( el( 'p', { class: 'rb-jog-vazio', text: 'Ainda não há jogos, atletas nem épocas registados nesta modalidade. Pode ajudar a contar a história ' + art.de + ' ' + nome.toLowerCase() + ' do SC Braga editando esta página.' } ) );
			var descricaoVazia = raiz.querySelector( '.rb-jog-hero__descricao' );
			if ( descricaoVazia && !descricaoVazia.textContent.trim() ) {
				descricaoVazia.textContent = 'A secção de ' + nome.toLowerCase() + ' do Sporting Clube de Braga.';
			}
			return Promise.resolve();
		}
		return dadosModalidade( api ).then( function ( d ) {
			var epocas = epocasDaModalidade( d );
			var naPrimeira = epocas.filter( function ( e ) {
				return e.divisao === 'I Divisão';
			} ).length;
			var jogos = epocas.reduce( function ( s, e ) {
				return s + e.jogos;
			}, 0 );
			var vitorias = epocas.reduce( function ( s, e ) {
				return s + e.v;
			}, 0 );
			var golos = epocas.reduce( function ( s, e ) {
				return s + e.gm;
			}, 0 );
			var titulos = [];
			Object.keys( d.palmares ).forEach( function ( p ) {
				d.palmares[ p ].forEach( function ( e ) {
					titulos.push( { prova: p, epoca: e } );
				} );
			} );

			// descrição curta no topo, quando não foi escrita na predefinição
			var descricao = raiz.querySelector( '.rb-jog-hero__descricao' );
			if ( descricao && !descricao.textContent.trim() && epocas.length ) {
				descricao.textContent = epocas.length + ' épocas e ' + jogos.toLocaleString( 'pt-PT' ) + ' jogos oficiais registados, de ' +
					epocaBonita( epocas[ epocas.length - 1 ].epoca ) + ' a ' + epocaBonita( epocas[ 0 ].epoca ) + '.';
			}
			// números por baixo do topo, como no jogador
			var hero = raiz.querySelector( '.rb-mod-hero' );
			hero.parentNode.insertBefore( el( 'div', { class: 'rb-jog-numeros' }, [
				[ jogos.toLocaleString( 'pt-PT' ), 'Jogos oficiais' ],
				[ jogos ? Math.round( vitorias / jogos * 100 ) + '%' : '—', 'Vitórias' ],
				[ golos.toLocaleString( 'pt-PT' ), 'Golos marcados' ],
				[ String( titulos.length ), 'Títulos' ],
				[ String( naPrimeira ), 'Épocas na I Divisão' ]
			].map( function ( x ) {
				return el( 'div', { class: 'rb-jog-numeros__item' }, [
					el( 'span', { class: 'rb-jog-numeros__valor', text: x[ 0 ] } ),
					el( 'span', { class: 'rb-jog-numeros__nome', text: x[ 1 ] } )
				] );
			} ) ), hero.nextSibling );
			// títulos no topo, à direita, com os anos por baixo
			if ( titulos.length ) {
				raiz.querySelector( '.rb-mod-hero__conteudo' ).appendChild( titulosNoTopo( api, titulos, true ) );
			}
			// ficha: sem dados escritos na predefinição, mostra o que se sabe dos jogos
			var ficha = raiz.querySelector( '.rb-mod-ficha' );
			if ( ficha && !ficha.querySelector( '.rb-jog-ficha__linha' ) && epocas.length ) {
				var atual = d.estadios.slice().sort( function ( a, b ) {
					return ( a.ate || '' ) < ( b.ate || '' ) ? 1 : -1;
				} )[ 0 ];
				[
					[ 'Primeira época', epocaBonita( epocas[ epocas.length - 1 ].epoca ) ],
					[ 'Épocas', String( epocas.length ) ],
					[ 'Jogos oficiais', jogos.toLocaleString( 'pt-PT' ) ],
					[ 'Na I Divisão', naPrimeira + ' épocas' ],
					[ 'Estádio', atual ? atual.estadio : '' ]
				].forEach( function ( l ) {
					if ( l[ 1 ] ) {
						ficha.appendChild( el( 'div', { class: 'rb-jog-ficha__linha' }, [ el( 'span', { text: l[ 0 ] } ), el( 'span', { text: l[ 1 ] } ) ] ) );
					}
				} );
			}
			var frases = introducaoModalidade( nome, d, epocas );
			var meio = Math.ceil( frases.length / 2 );
			[ frases.slice( 0, meio ), frases.slice( meio ) ].forEach( function ( grupo ) {
				if ( grupo.length ) {
					introducao.appendChild( el( 'p', { class: 'rb-mod-intro__texto', text: grupo.join( ' ' ) } ) );
				}
			} );
			paineis.jogos.appendChild( cartaoFinais( d.finais ) );
			paineis.epocas.appendChild( cartaoEpocas( epocas ) );
			paineis.lendas.appendChild( cartaoLendas( api, d ) );
			paineis.treinadores.appendChild( cartaoTreinadores( d.treinadoresTop ) );
			paineis.estadios.appendChild( cartaoEstadios( api, d.estadios ) );
		} );
	}

	/* ------------------------------------------------------------------
	   23. Página Figuras (Categoria:Jogadores do SC Braga)
	   Grelha de cartões como a da Página Principal, com pesquisa pelo
	   nome, filtros por posição (e treinadores), ordenação e "Ver mais".
	   ------------------------------------------------------------------ */
	var FIGURAS_POR_PAGINA = 24;
	var FILTROS_PAGINA_FIGURAS = [
		{ chave: 'todos', texto: 'Todos' },
		{ chave: 'Guarda-redes', texto: 'Guarda-redes' },
		{ chave: 'Defesa', texto: 'Defesas' },
		{ chave: 'Médio', texto: 'Médios' },
		{ chave: 'Avançado', texto: 'Avançados' },
		{ chave: 'treinadores', texto: 'Treinadores' }
	];
	var ORDENS_FIGURAS = [
		{ chave: 'jogos', texto: 'Mais jogos', campo: 'jogos DESC' },
		{ chave: 'golos', texto: 'Mais golos', campo: 'golos DESC' },
		{ chave: 'recentes', texto: 'Mais recentes', campo: 'epocas DESC' },
		{ chave: 'nome', texto: 'A–Z', campo: '_pageName' }
	];

	function criarPaginaFiguras( api ) {
		var caixa = document.querySelector( '.rb-figuras-lista' );
		if ( !caixa ) {
			return Promise.resolve();
		}
		var estado = { filtro: 'todos', ordem: 'jogos', termo: '', offset: 0 };
		var pesquisa = el( 'input', { type: 'search', class: 'rb-figuras-pesquisa', placeholder: 'Procurar pelo nome…', 'aria-label': 'Procurar jogadores e treinadores pelo nome' } );
		var filtros = el( 'div', { class: 'rb-jog-filtros rb-figuras-filtros' } );
		var ordens = el( 'div', { class: 'rb-jog-filtros rb-figuras-ordens' } );
		var contagem = el( 'p', { class: 'rb-pesq-total' } );
		var grelha = el( 'div', { class: 'rb-pp-figuras rb-figuras-grelha' } );
		var mais = el( 'button', { type: 'button', class: 'rb-filtro rb-figuras-mais', text: 'Ver mais' } );
		caixa.appendChild( el( 'div', { class: 'rb-figuras-barra' }, [ pesquisa, filtros ] ) );
		caixa.appendChild( el( 'div', { class: 'rb-figuras-barra rb-figuras-barra--segunda' }, [ contagem, ordens ] ) );
		caixa.appendChild( grelha );
		caixa.appendChild( mais );

		function marcar( grupo, chave ) {
			grupo.querySelectorAll( 'button' ).forEach( function ( b ) {
				b.setAttribute( 'aria-pressed', b.dataset.chave === chave ? 'true' : 'false' );
			} );
		}
		FILTROS_PAGINA_FIGURAS.forEach( function ( f ) {
			var b = el( 'button', { type: 'button', class: 'rb-filtro', 'data-chave': f.chave, text: f.texto } );
			b.addEventListener( 'click', function () {
				estado.filtro = f.chave;
				carregar( true );
			} );
			filtros.appendChild( b );
		} );
		ORDENS_FIGURAS.forEach( function ( o ) {
			var b = el( 'button', { type: 'button', class: 'rb-filtro', 'data-chave': o.chave, text: o.texto } );
			b.addEventListener( 'click', function () {
				estado.ordem = o.chave;
				carregar( true );
			} );
			ordens.appendChild( b );
		} );
		var espera;
		pesquisa.addEventListener( 'input', function () {
			clearTimeout( espera );
			espera = setTimeout( function () {
				estado.termo = pesquisa.value.trim();
				carregar( true );
			}, 250 );
		} );
		mais.addEventListener( 'click', function () {
			carregar( false );
		} );

		var pedido = 0;
		function carregar( reiniciar ) {
			var meu = ++pedido;
			if ( reiniciar ) {
				estado.offset = 0;
			}
			marcar( filtros, estado.filtro );
			marcar( ordens, estado.ordem );
			var treinadores = estado.filtro === 'treinadores';
			// os treinadores não têm golos nem posição
			ordens.querySelector( '[data-chave="golos"]' ).hidden = treinadores;
			var ordem = ORDENS_FIGURAS.filter( function ( o ) {
				return o.chave === estado.ordem;
			} )[ 0 ];
			if ( treinadores && ordem.chave === 'golos' ) {
				ordem = ORDENS_FIGURAS[ 0 ];
			}
			// os treinadores contam os jogos a partir da tabela dos jogos
			var prefixo = treinadores ? 'T.' : '';
			var condicoes = [];
			if ( !treinadores && estado.filtro !== 'todos' ) {
				condicoes.push( 'posicao=' + entreAspas( estado.filtro ) );
			}
			if ( estado.termo ) {
				condicoes.push( prefixo + '_pageName LIKE ' + entreAspas( '%' + estado.termo.replace( /[%_]/g, '' ) + '%' ) );
			}
			var where = condicoes.join( ' AND ' );
			var lista = cargo( api, treinadores ? {
				tables: 'Treinadores=T,Jogos=J',
				join_on: 'T._pageName=J.treinador',
				fields: 'T._pageName=pagina,T.foto=foto,T.epocas=epocas,COUNT(J._ID)=jogos',
				where: where,
				group_by: 'T._pageName',
				order_by: ( ordem.chave === 'jogos' ? 'jogos DESC' : 'T.' + ordem.campo ) + ( ordem.chave === 'nome' ? '' : ',T._pageName' ),
				limit: FIGURAS_POR_PAGINA,
				offset: estado.offset
			} : {
				tables: 'Jogadores',
				fields: '_pageName=pagina,foto,posicao,jogos,golos,epocas',
				where: where,
				order_by: ordem.campo + ( ordem.chave === 'nome' ? '' : ',_pageName' ),
				limit: FIGURAS_POR_PAGINA,
				offset: estado.offset
			} );
			var total = cargo( api, { tables: treinadores ? 'Treinadores=T' : 'Jogadores', fields: 'COUNT(*)=n', where: where, limit: 1 } );
			return $.when( lista, total ).then( function ( itens, contas ) {
				if ( meu !== pedido ) {
					return; // entretanto pediu-se outra coisa
				}
				if ( reiniciar ) {
					grelha.innerHTML = '';
				}
				itens.forEach( function ( f ) {
					var golos = Number( f.golos ) || 0;
					grelha.appendChild( cartaoFigura( {
						pagina: f.pagina,
						foto: f.foto,
						numero: estado.ordem === 'golos' && !treinadores ? String( golos ) : f.jogos,
						unidade: estado.ordem === 'golos' && !treinadores ? ( golos === 1 ? 'golo' : 'golos' ) : 'jogos',
						etiqueta: treinadores ? 'Treinador' : 'Jogador',
						info: [ treinadores ? '' : f.posicao, intervaloEpocas( f.epocas ) ].filter( Boolean ).join( ' · ' )
					} ) );
				} );
				estado.offset += itens.length;
				var n = contas[ 0 ] ? Number( contas[ 0 ].n ) : 0;
				contagem.textContent = n ? 'A mostrar ' + estado.offset.toLocaleString( 'pt-PT' ) + ' de ' + n.toLocaleString( 'pt-PT' ) :
					'Nenhum resultado' + ( estado.termo ? ' para «' + estado.termo + '»' : '' ) + '.';
				mais.hidden = estado.offset >= n;
				return Promise.all( Array.prototype.map.call( grelha.querySelectorAll( 'img' ), esperarImagem ) );
			} );
		}
		return carregar( true );
	}

	/* ------------------------------------------------------------------
	   24. Página do treinador (Infobox Treinador)
	   A predefinição desenha uma tabela simples; aqui troca-se pelo mesmo
	   topo do jogador (foto, nome, números e títulos), com a ficha na
	   lateral e as épocas no banco, tudo a partir dos jogos do wiki.
	   Num jogador que também foi treinador, a mesma informação aparece
	   no Resumo, na secção "Como treinador".
	   ------------------------------------------------------------------ */
	var MESES_LONGOS = [ 'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro' ];

	// "1951-06-27" → "27 de junho de 1951"
	function dataLonga( d ) {
		var p = ( d || '' ).split( '-' );
		if ( p.length < 3 ) {
			return d || '';
		}
		return Number( p[ 2 ] ) + ' de ' + MESES_LONGOS[ Number( p[ 1 ] ) - 1 ] + ' de ' + p[ 0 ];
	}

	// jogos de um treinador: por época, totais e finais ganhas (os títulos)
	function dadosTreinador( api, nome ) {
		var quem = 'treinador=' + entreAspas( nome );
		return $.when(
			cargo( api, {
				tables: 'Jogos',
				fields: 'epoca,COUNT(*)=jogos,SUM(resultado="Vitória")=v,SUM(resultado="Empate")=e,SUM(resultado="Derrota")=d,SUM(golos_braga)=gm,SUM(golos_adversario)=gs',
				where: quem + ' AND tipo="Oficial"', group_by: 'epoca', order_by: 'epoca DESC', limit: 100
			} ),
			cargo( api, {
				tables: 'Jogos',
				fields: '_pageName=pagina,data,epoca,competicao,fase,adversario,local,golos_braga=gb,golos_adversario=ga,penaltis,resultado',
				where: quem + ' AND fase LIKE "Final%"', order_by: 'data DESC', limit: 30
			} )
		).then( function ( epocas, finais ) {
			var t = { epocas: epocas, finais: finais, jogos: 0, v: 0, e: 0, d: 0, titulos: [] };
			epocas.forEach( function ( e ) {
				t.jogos += Number( e.jogos ) || 0;
				t.v += Number( e.v ) || 0;
				t.e += Number( e.e ) || 0;
				t.d += Number( e.d ) || 0;
			} );
			finais.forEach( function ( j ) {
				var ganhou = j.resultado === 'Vitória';
				if ( j.penaltis ) {
					var p = j.penaltis.split( '-' );
					ganhou = Number( p[ 0 ] ) > Number( p[ 1 ] );
				}
				if ( ganhou ) {
					t.titulos.push( { prova: j.competicao, epoca: j.epoca } );
				}
			} );
			return t;
		} );
	}

	// tabela das épocas no banco, dentro de uma caixa
	function tabelaEpocasTreinador( t ) {
		return tabela( [ 'Época', 'Jogos', 'V', 'E', 'D', 'Golos' ], t.epocas.map( function ( e ) {
			return linha( [ ligacaoPagina( 'Época ' + e.epoca, epocaBonita( e.epoca ) ), e.jogos, e.v, e.e, e.d, e.gm + '–' + e.gs ] );
		} ).concat( [ linha( [ 'No SC Braga', t.jogos, t.v, t.e, t.d, '' ], 'rb-jog-tabela__total' ) ] ) );
	}

	// no Resumo de um jogador que também foi treinador do clube
	function cartaoComoTreinador( t ) {
		var s = cartaoJogador( 'Como treinador', 'No banco do SC Braga' );
		s.appendChild( el( 'p', { class: 'rb-mod-intro__texto', text: textoJogos( t.jogos ) + ' em ' + t.epocas.length + ( t.epocas.length === 1 ? ' época' : ' épocas' ) +
			': ' + t.v + ' vitórias, ' + t.e + ' empates e ' + t.d + ' derrotas' + ( t.titulos.length ? ', com ' + t.titulos.length + ( t.titulos.length === 1 ? ' título.' : ' títulos.' ) : '.' ) } ) );
		s.appendChild( tabelaEpocasTreinador( t ) );
		return s;
	}

	// barra de números por baixo do topo
	function barraNumeros( itens ) {
		return el( 'div', { class: 'rb-jog-numeros' }, itens.map( function ( x ) {
			return el( 'div', { class: 'rb-jog-numeros__item' }, [
				el( 'span', { class: 'rb-jog-numeros__valor', text: x[ 0 ] } ),
				el( 'span', { class: 'rb-jog-numeros__nome', text: x[ 1 ] } )
			] );
		} ) );
	}

	// barra dos separadores, com "Editar página" à direita
	function barraSeparadores( seccoes, abrir, formulario ) {
		var barra = el( 'nav', { class: 'rb-jog-separadores', 'aria-label': 'Secções da página' } );
		var botoes = {};
		seccoes.forEach( function ( s ) {
			var a = el( 'a', { href: '#' + s[ 0 ], text: s[ 1 ] } );
			a.addEventListener( 'click', function ( e ) {
				e.preventDefault();
				abrir( s[ 0 ] );
			} );
			botoes[ s[ 0 ] ] = a;
			barra.appendChild( a );
		} );
		// editar a página, encostado à direita da barra
		barra.appendChild( botaoEditar( formulario ) );
		return { barra: barra, botoes: botoes };
	}

	// nome com o apelido em itálico
	function nomeComApelido( alvo, nome ) {
		var partes = nome.split( ' ' );
		alvo.textContent = '';
		if ( partes.length > 1 ) {
			alvo.appendChild( document.createTextNode( partes.slice( 0, -1 ).join( ' ' ) + ' ' ) );
			alvo.appendChild( el( 'em', { text: partes[ partes.length - 1 ] } ) );
		} else {
			alvo.textContent = nome;
		}
	}

	function criarPaginaTreinador( api ) {
		var tabelaInfo = document.querySelector( '.mw-parser-output > table.infobox-treinador' );
		if ( !tabelaInfo || document.querySelector( '.rb-jog' ) ) {
			return Promise.resolve();
		}
		var pagina = mw.config.get( 'wgTitle' );
		var saida = tabelaInfo.parentNode;

		// texto da página: as linhas automáticas viram dados, o resto é a biografia
		var bio = el( 'div', { class: 'rb-jog-bio__texto' } );
		var nomeCompleto = '';
		var proveniencia = '';
		Array.prototype.slice.call( saida.children ).forEach( function ( no ) {
			if ( no === tabelaInfo ) {
				return;
			}
			var texto = no.textContent.trim();
			var m;
			if ( ( m = texto.match( /^Nome completo na fonte:\s*(.+?)\.?$/ ) ) ) {
				nomeCompleto = m[ 1 ];
				no.remove();
			} else if ( ( m = texto.match( /^Primeira proveniência registada:\s*(.+?)\.?$/ ) ) ) {
				proveniencia = m[ 1 ];
				no.remove();
			} else if ( /^Estreia indicada na fonte:/.test( texto ) ) {
				no.remove();
			} else if ( !no.matches( '.mw-empty-elt, link, meta, #toc, .toc' ) ) {
				bio.appendChild( no );
			}
		} );

		// topo: foto, nome e descrição; números por baixo
		var foto = el( 'div', { class: 'rb-jog-hero__foto' } );
		var nomeEl = el( 'div', { class: 'rb-jog-hero__nome' } );
		nomeComApelido( nomeEl, pagina );
		var descricao = el( 'div', { class: 'rb-jog-hero__descricao' } );
		var etiquetas = el( 'div', { class: 'rb-jog-hero__etiquetas' } );
		var conteudo = el( 'div', { class: 'rb-jog-hero__conteudo' }, [ foto, el( 'div', { class: 'rb-jog-hero__texto' }, [ nomeEl, descricao, etiquetas ] ) ] );
		var raiz = el( 'div', { class: 'rb-jog rb-treinador' }, [ el( 'div', { class: 'rb-jog-hero' }, [ conteudo ] ) ] );
		saida.insertBefore( raiz, saida.firstChild );
		tabelaInfo.remove();

		var principal = el( 'div', { class: 'rb-jog-principal' } );
		var ficha = el( 'div', { class: 'rb-jog-cartao rb-jog-ficha' }, [ el( 'div', { class: 'rb-pp-rotulo', text: 'Ficha do treinador' } ) ] );
		var lateral = el( 'div', { class: 'rb-jog-lateral' }, [ ficha, cartaoContribuir( 'Tem fotografias ou recortes de ' + pagina + '?' ), cartaoUltimaEdicao( api ) ] );
		var corpo = el( 'div', { class: 'rb-jog-corpo' }, [ principal, lateral ] );
		var sep = barraSeparadores( [ [ 'resumo', 'Resumo' ] ], function () {}, 'Treinador' );
		sep.botoes.resumo.setAttribute( 'aria-current', 'page' );

		return $.when(
			cargo( api, {
				tables: 'Treinadores',
				fields: 'foto,data_nascimento,data_nascimento_texto,data_falecimento,data_falecimento_texto,nacionalidade,epocas',
				where: '_pageName=' + entreAspas( pagina ), limit: 1
			} ),
			dadosTreinador( api, pagina )
		).then( function ( linhas, t ) {
			var info = linhas[ 0 ] || {};
			foto.appendChild( fotoPessoa( info.foto ) );
			var epocas = ( info.epocas || '' ).match( /\d{4}-\d{2}/g ) || t.epocas.map( function ( e ) {
				return e.epoca;
			} ).reverse();
			var intervalo = intervaloEpocas( epocas.join( ', ' ) );
			if ( info.nacionalidade ) {
				etiquetas.appendChild( el( 'span', { class: 'rb-jog-etiqueta', text: info.nacionalidade } ) );
			}
			descricao.textContent = 'Treinador do SC Braga' + ( epocas.length === 1 ? ' na época ' + epocaBonita( epocas[ 0 ] ) : intervalo ? ' entre ' + intervalo.replace( '–', ' e ' ) : '' ) + '.' +
				( t.jogos ? ' ' + textoJogos( t.jogos ) + ' no banco, com ' + t.v + ( t.v === 1 ? ' vitória.' : ' vitórias.' ) : '' );
			raiz.appendChild( barraNumeros( [
				[ String( t.jogos || '—' ), 'Jogos no banco' ],
				[ String( t.v ), 'Vitórias' ],
				[ String( t.e ), 'Empates' ],
				[ String( t.d ), 'Derrotas' ],
				[ t.jogos ? Math.round( t.v / t.jogos * 100 ) + '%' : '—', 'Vitórias (%)' ]
			] ) );
			raiz.appendChild( sep.barra );
			raiz.appendChild( corpo );
			if ( t.titulos.length ) {
				conteudo.appendChild( titulosNoTopo( api, t.titulos, true ) );
			}
			// ficha
			var nascimento = info.data_nascimento_texto || dataLonga( info.data_nascimento );
			[
				[ 'Nome', nomeCompleto ],
				[ 'Nascimento', nascimento ],
				[ 'Falecimento', info.data_falecimento_texto || dataLonga( info.data_falecimento ) ],
				[ 'Nacionalidade', info.nacionalidade ],
				[ 'Épocas', epocas.length ? String( epocas.length ) : '' ],
				[ 'No clube', intervalo ],
				[ 'Veio de', proveniencia ]
			].forEach( function ( l ) {
				if ( l[ 1 ] ) {
					ficha.appendChild( el( 'div', { class: 'rb-jog-ficha__linha' }, [ el( 'span', { text: l[ 0 ] } ), el( 'span', { text: l[ 1 ] } ) ] ) );
				}
			} );
			colocarBandeiras( raiz );
			// conteúdo: biografia (se houver), épocas no banco e finais
			if ( bio.textContent.trim() ) {
				var sb = cartaoJogador( 'Biografia', 'A história de ' + pagina );
				sb.appendChild( bio );
				principal.appendChild( sb );
			}
			if ( t.epocas.length ) {
				var se = cartaoJogador( 'No banco', 'Época a época' );
				se.appendChild( tabelaEpocasTreinador( t ) );
				principal.appendChild( se );
			} else {
				principal.appendChild( el( 'p', { class: 'rb-jog-vazio', text: 'Ainda não há jogos com ' + pagina + ' no banco registados no wiki.' } ) );
			}
			if ( t.finais.length ) {
				var sf = el( 'section', { class: 'rb-jog-jogos' }, [ el( 'div', { class: 'rb-jog-jogos__cabecalho' }, [ el( 'div', {}, [
					el( 'div', { class: 'rb-pp-rotulo', text: 'Jogos marcantes' } ),
					el( 'h2', { class: 'rb-jog-cartao__titulo', text: 'As finais' } )
				] ) ] ) ] );
				var grelha = el( 'div', { class: 'rb-jog-jogos__grelha' } );
				t.finais.forEach( function ( j ) {
					grelha.appendChild( el( 'a', { class: 'rb-jog-jogo', href: mw.util.getUrl( j.pagina ) }, [
						el( 'span', { class: 'rb-jog-jogo__prova', text: j.competicao + ' · ' + j.fase + ' · ' + ( j.data || '' ).slice( 0, 4 ) } ),
						el( 'b', { text: placar( j ) } ),
						el( 'span', { class: 'rb-jog-jogo__data', text: textoResultado( j ) } )
					] ) );
				} );
				sf.appendChild( grelha );
				principal.appendChild( sf );
			}
			return esperarImagem( foto.querySelector( 'img' ) );
		} );
	}

	/* ------------------------------------------------------------------
	   25. Página da época (Infobox Época)
	   O mesmo topo das outras páginas (nome, números e títulos da época),
	   separadores com as listas que a predefinição já gera (jogos, plantel
	   e marcadores) e a ficha (com a fotografia do plantel) na lateral.
	   O plantel ganha jogos, golos, cara e bandeira; os marcadores passam
	   a um pódio com os três primeiros e uma tabela com os restantes.
	   ------------------------------------------------------------------ */
	var SEPARADORES_EPOCA = [ [ 'jogos', 'Jogos', /jogos/i ], [ 'plantel', 'Plantel', /plantel/i ], [ 'marcadores', 'Marcadores', /marcador/i ] ];

	// jogos e golos de cada jogador numa época: das fichas de jogo (jogos oficiais);
	// nas épocas sem fichas, das estatísticas de cada jogador
	function numerosDaEpoca( api, epoca ) {
		var onde = 'Jogos.epoca=' + entreAspas( epoca ) + ' AND Jogos.tipo="Oficial"';
		return $.when(
			cargo( api, { tables: 'Participacoes,Jogos', join_on: 'Participacoes._pageName=Jogos._pageName', fields: 'Participacoes.jogador=j,COUNT(*)=n', where: onde, group_by: 'Participacoes.jogador', limit: 300 } ),
			cargo( api, { tables: 'Golos,Jogos', join_on: 'Golos._pageName=Jogos._pageName', fields: 'Golos.jogador=j,COUNT(*)=n', where: onde + ' AND Golos.tipo<>"Autogolo"', group_by: 'Golos.jogador', limit: 300 } ),
			cargo( api, { tables: 'EstatisticasJogador', fields: '_pageName=j,SUM(jogos)=jogos,SUM(golos)=golos', where: 'epoca=' + entreAspas( epoca ), group_by: '_pageName', limit: 300 } )
		).then( function ( part, golos, stats ) {
			var porJogador = {};
			function linha( nome ) {
				porJogador[ nome ] = porJogador[ nome ] || { jogos: 0, golos: 0 };
				return porJogador[ nome ];
			}
			if ( part.length ) {
				part.forEach( function ( p ) {
					linha( p.j ).jogos = Number( p.n ) || 0;
				} );
				golos.forEach( function ( g ) {
					linha( g.j ).golos = Number( g.n ) || 0;
				} );
			} else {
				stats.forEach( function ( s ) {
					var l = linha( s.j );
					l.jogos = Number( s.jogos ) || 0;
					l.golos = Number( s.golos ) || 0;
				} );
			}
			return porJogador;
		} );
	}

	// fotografia, posição e nacionalidade de uma lista de jogadores (em grupos de 40)
	function fichasDeJogadores( api, nomes ) {
		var grupos = [];
		for ( var i = 0; i < nomes.length; i += 40 ) {
			grupos.push( cargo( api, {
				tables: 'Jogadores', fields: '_pageName=pagina,foto,posicao,nacionalidade',
				where: '_pageName IN (' + nomes.slice( i, i + 40 ).map( entreAspas ).join( ',' ) + ')', limit: 40
			} ) );
		}
		return $.when.apply( $, grupos ).then( function () {
			var porNome = {};
			Array.prototype.forEach.call( arguments, function ( lista ) {
				( lista || [] ).forEach( function ( f ) {
					porNome[ f.pagina ] = f;
				} );
			} );
			return porNome;
		} );
	}

	// jogador com a cara antes do nome
	function jogadorComCara( nome, ficha ) {
		return el( 'a', { class: 'rb-epoca-jogador', href: mw.util.getUrl( nome ) }, [
			el( 'span', { class: 'rb-epoca-jogador__cara' }, [ fotoPessoa( ficha && ficha.foto ) ] ),
			el( 'span', { text: nome } )
		] );
	}

	// plantel (com jogos, golos, cara e bandeira) e marcadores (pódio e restantes)
	function plantelEMarcadores( api, epoca, paineis ) {
		var tabelaPlantel = paineis.plantel && paineis.plantel.querySelector( 'table' );
		var nomesPlantel = tabelaPlantel ? Array.prototype.map.call( tabelaPlantel.querySelectorAll( 'tbody tr td:first-child a' ), function ( a ) {
			return ( a.getAttribute( 'title' ) || a.textContent ).replace( / \(página não existe\)$/, '' );
		} ) : [];
		numerosDaEpoca( api, epoca ).then( function ( numeros ) {
			var marcadores = Object.keys( numeros ).filter( function ( n ) {
				return numeros[ n ].golos > 0;
			} ).sort( function ( a, b ) {
				return numeros[ b ].golos - numeros[ a ].golos || numeros[ a ].jogos - numeros[ b ].jogos;
			} );
			var nomes = nomesPlantel.concat( marcadores ).filter( function ( n, i, l ) {
				return l.indexOf( n ) === i;
			} );
			return fichasDeJogadores( api, nomes ).then( function ( fichas ) {
				if ( tabelaPlantel && nomesPlantel.length ) {
					var ordem = nomesPlantel.slice().sort( function ( a, b ) {
						return ( numeros[ b ] || {} ).jogos - ( numeros[ a ] || {} ).jogos || 0;
					} );
					var corpo = el( 'tbody' );
					ordem.forEach( function ( nome ) {
						var f = fichas[ nome ] || {};
						var n = numeros[ nome ] || { jogos: 0, golos: 0 };
						var pais = el( 'td', { class: 'rb-com-bandeira-celula' } );
						var b = bandeira( f.nacionalidade );
						if ( b ) {
							pais.appendChild( b );
						}
						pais.appendChild( document.createTextNode( f.nacionalidade || '' ) );
						corpo.appendChild( el( 'tr', {}, [
							el( 'td', {}, [ jogadorComCara( nome, f ) ] ),
							el( 'td', { text: f.posicao || '' } ),
							pais,
							el( 'td', { text: String( n.jogos || '—' ) } ),
							el( 'td', { text: String( n.golos || '—' ) } )
						] ) );
					} );
					var nova = el( 'table', { class: 'rb-jog-tabela rb-epoca-plantel-tabela' }, [
						el( 'thead', {}, [ el( 'tr', {}, [ 'Jogador', 'Posição', 'Nacionalidade', 'Jogos', 'Golos' ].map( function ( c ) {
							return el( 'th', { text: c } );
						} ) ) ] ),
						corpo
					] );
					tabelaPlantel.parentNode.replaceChild( nova, tabelaPlantel );
				}
				if ( paineis.marcadores && marcadores.length ) {
					var cartao = cartaoJogador( '', 'Marcadores' );
					var podio = el( 'div', { class: 'rb-epoca-podio' } );
					marcadores.slice( 0, 3 ).forEach( function ( nome, i ) {
						var f = fichas[ nome ] || {};
						podio.appendChild( el( 'a', { class: 'rb-epoca-podio__lugar rb-epoca-podio__lugar--' + ( i + 1 ), href: mw.util.getUrl( nome ) }, [
							el( 'span', { class: 'rb-epoca-podio__foto' }, [ fotoPessoa( f.foto ) ] ),
							el( 'span', { class: 'rb-epoca-podio__posicao', text: ( i + 1 ) + '.º' } ),
							el( 'b', { class: 'rb-epoca-podio__nome', text: nome } ),
							el( 'span', { class: 'rb-epoca-podio__golos' }, [ el( 'b', { text: String( numeros[ nome ].golos ) } ), document.createTextNode( numeros[ nome ].golos === 1 ? ' golo' : ' golos' ) ] )
						] ) );
					} );
					cartao.appendChild( podio );
					var resto = marcadores.slice( 3 );
					if ( resto.length ) {
						var lista = el( 'tbody' );
						resto.forEach( function ( nome, i ) {
							lista.appendChild( el( 'tr', {}, [
								el( 'td', { text: ( i + 4 ) + '.º' } ),
								el( 'td', {}, [ jogadorComCara( nome, fichas[ nome ] ) ] ),
								el( 'td', { text: String( numeros[ nome ].jogos || '—' ) } ),
								el( 'td', { text: String( numeros[ nome ].golos ) } )
							] ) );
						} );
						cartao.appendChild( el( 'div', { class: 'rb-jog-tabela-caixa' }, [ el( 'table', { class: 'rb-jog-tabela rb-epoca-marcadores' }, [
							el( 'thead', {}, [ el( 'tr', {}, [ '', 'Jogador', 'Jogos', 'Golos' ].map( function ( c ) {
								return el( 'th', { text: c } );
							} ) ) ] ),
							lista
						] ) ] ) );
					}
					paineis.marcadores.innerHTML = '';
					paineis.marcadores.appendChild( cartao );
				}
			} );
		} );
	}

	// tabela dos jogos da época, mais simples de ler:
	// Adversário (com bolinha C/F) · Competição · Fase · Resultado (com bolinha V/E/D) · Data
	function simplificarTabelaJogos( tabela ) {
		var cabecalhos = Array.prototype.map.call( tabela.querySelectorAll( 'tr:first-child th' ), function ( th ) {
			return th.textContent.trim();
		} );
		var col = function ( nome ) {
			return cabecalhos.indexOf( nome );
		};
		var iJogo = col( 'Jogo' ), iLocal = col( 'Local' ), iVed = col( 'V/E/D' );
		if ( iJogo < 0 ) {
			return;
		}
		var ordem = [ iJogo, col( 'Competição' ), col( 'Fase' ), col( 'Resultado' ), col( 'Data' ) ].filter( function ( i ) {
			return i >= 0;
		} );
		var iResultado = col( 'Resultado' );
		Array.prototype.forEach.call( tabela.querySelectorAll( 'tr' ), function ( tr ) {
			var celulas = Array.prototype.slice.call( tr.children );
			var celJogo = celulas[ iJogo ];
			if ( celJogo && celJogo.tagName === 'TH' ) {
				celJogo.firstChild.textContent = 'Adversário';
			}
			if ( celJogo && celJogo.tagName === 'TD' ) {
				var a = celJogo.querySelector( 'a' );
				if ( a ) {
					// "2013-08-16 FC Paços Ferreira vs SC Braga" → "FC Paços Ferreira" e bolinha C/F
					var equipas = a.textContent.replace( /^\d{4}-\d{2}-\d{2} /, '' ).split( / vs /i );
					var adversario = equipas.filter( function ( e ) {
						return !/^SC Braga$/i.test( e.trim() );
					} )[ 0 ] || equipas.join( ' vs ' );
					a.textContent = adversario.trim();
					var local = iLocal >= 0 ? celulas[ iLocal ].textContent.trim() : ( /^SC Braga/i.test( equipas[ 0 ] ) ? 'Casa' : 'Fora' );
					if ( /^(Casa|Fora)$/.test( local ) ) {
						a.appendChild( el( 'sup', {
							class: 'rb-local rb-local--' + ( local === 'Casa' ? 'casa' : 'fora' ),
							title: local === 'Casa' ? 'Em casa' : 'Fora',
							text: local === 'Casa' ? 'C' : 'F'
						} ) );
					}
				}
				// bolinha V/E/D antes do resultado
				var ved = iVed >= 0 ? celulas[ iVed ].textContent.trim().charAt( 0 ).toUpperCase() : '';
				var celRes = celulas[ iResultado ];
				if ( celRes && /^[VED]$/.test( ved ) ) {
					celRes.insertBefore( el( 'span', {
						class: 'rb-ved rb-ved--' + ved.toLowerCase(),
						title: { V: 'Vitória', E: 'Empate', D: 'Derrota' }[ ved ],
						text: ved
					} ), celRes.firstChild );
				}
			}
			// nova ordem das colunas; "Local" e "V/E/D" saem
			celulas.forEach( function ( c ) {
				c.remove();
			} );
			ordem.forEach( function ( i ) {
				if ( celulas[ i ] ) {
					tr.appendChild( celulas[ i ] );
				}
			} );
		} );
	}

	function criarPaginaEpoca( api ) {
		var tabelaInfo = document.querySelector( '.mw-parser-output > table.infobox-epoca' );
		if ( !tabelaInfo ) {
			return Promise.resolve();
		}
		var saida = tabelaInfo.parentNode;
		var epoca = ( mw.config.get( 'wgTitle' ).match( /\d{4}-\d{2}/ ) || [ '' ] )[ 0 ];

		// ficha: a fotografia do plantel e as linhas da tabela da predefinição
		var ficha = el( 'div', { class: 'rb-jog-cartao rb-jog-ficha' }, [ el( 'div', { class: 'rb-pp-rotulo', text: 'Ficha da época' } ) ] );
		var fotoPlantel = tabelaInfo.querySelector( 'img' );
		if ( fotoPlantel ) {
			ficha.appendChild( el( 'img', { class: 'rb-epoca-plantel', src: fotoPlantel.currentSrc || fotoPlantel.src, alt: 'Plantel' } ) );
		}
		Array.prototype.forEach.call( tabelaInfo.querySelectorAll( 'tr' ), function ( tr ) {
			var th = tr.querySelector( 'th' ), td = tr.querySelector( 'td' );
			if ( th && td && td.textContent.trim() && !td.querySelector( 'img' ) ) {
				var valor = el( 'span' );
				Array.prototype.slice.call( td.childNodes ).forEach( function ( n ) {
					valor.appendChild( n );
				} );
				ficha.appendChild( el( 'div', { class: 'rb-jog-ficha__linha' }, [ el( 'span', { text: th.textContent.trim().replace( /\(es\)$/, '' ) } ), valor ] ) );
			}
		} );

		// secções do texto (cada título de nível 2 começa uma) para os separadores
		var paineis = {};
		SEPARADORES_EPOCA.forEach( function ( s ) {
			paineis[ s[ 0 ] ] = el( 'div', { class: 'rb-jog-painel', 'data-painel': s[ 0 ] } );
		} );
		var atual = null;
		Array.prototype.slice.call( saida.children ).forEach( function ( no ) {
			if ( no === tabelaInfo || no.matches( 'link, meta, .mw-empty-elt, #toc, .toc' ) ) {
				return;
			}
			// a navegação entre épocas sai: a lateral já tem a anterior e a seguinte
			if ( no.matches( '.navbox, table' ) && /Épocas de /.test( ( no.querySelector( 'th' ) || {} ).textContent || '' ) ) {
				no.remove();
				return;
			}
			if ( no.matches( '.mw-heading2, h2' ) ) {
				var titulo = no.textContent.replace( /\[.*$/, '' ).trim();
				var destino = SEPARADORES_EPOCA.filter( function ( s ) {
					return s[ 2 ].test( titulo );
				} )[ 0 ];
				atual = cartaoJogador( '', titulo );
				paineis[ destino ? destino[ 0 ] : 'jogos' ].appendChild( atual );
				no.remove();
				return;
			}
			if ( !atual ) {
				atual = cartaoJogador( '', '' );
				paineis.jogos.appendChild( atual );
			}
			// títulos de nível 3 ficam como subtítulos; tabelas dentro de uma caixa
			if ( no.matches( '.mw-heading3, h3' ) ) {
				atual.appendChild( el( 'h3', { class: 'rb-epoca-subtitulo', text: no.textContent.replace( /\[.*$/, '' ).trim() } ) );
				no.remove();
				return;
			}
			if ( no.matches( 'table' ) ) {
				no.classList.add( 'rb-jog-tabela' );
				simplificarTabelaJogos( no );
				atual.appendChild( el( 'div', { class: 'rb-jog-tabela-caixa' }, [ no ] ) );
				return;
			}
			atual.appendChild( no );
		} );

		// topo
		var nomeEl = el( 'div', { class: 'rb-jog-hero__nome' }, [ document.createTextNode( 'Época ' ), el( 'em', { text: epocaBonita( epoca ) } ) ] );
		var descricao = el( 'div', { class: 'rb-jog-hero__descricao' } );
		var conteudo = el( 'div', { class: 'rb-jog-hero__conteudo' }, [ el( 'div', { class: 'rb-jog-hero__texto' }, [ nomeEl, descricao ] ) ] );
		var raiz = el( 'div', { class: 'rb-jog rb-epoca' }, [ el( 'div', { class: 'rb-jog-hero rb-jog-hero--sem-foto' }, [ conteudo ] ) ] );
		saida.insertBefore( raiz, saida.firstChild );
		tabelaInfo.remove();

		var seccoes = SEPARADORES_EPOCA.filter( function ( s ) {
			return paineis[ s[ 0 ] ].childNodes.length;
		} );
		var principal = el( 'div', { class: 'rb-jog-principal' }, seccoes.map( function ( s ) {
			return paineis[ s[ 0 ] ];
		} ) );
		var vizinhas = el( 'div', { class: 'rb-jogo-vizinhos' } );
		var lateral = el( 'div', { class: 'rb-jog-lateral' }, [ ficha, vizinhas, cartaoContribuir( 'Tem fotografias, bilhetes ou recortes da época ' + epocaBonita( epoca ) + '?' ), cartaoUltimaEdicao( api ) ] );
		var corpo = el( 'div', { class: 'rb-jog-corpo' }, [ principal, lateral ] );
		var sep = barraSeparadores( seccoes, abrir, 'Época' );
		function abrir( k ) {
			seccoes.forEach( function ( s ) {
				paineis[ s[ 0 ] ].hidden = s[ 0 ] !== k;
				sep.botoes[ s[ 0 ] ].setAttribute( 'aria-current', s[ 0 ] === k ? 'page' : 'false' );
			} );
		}

		// época anterior e seguinte (só as que existem)
		var ano = Number( epoca.slice( 0, 4 ) );
		var nomeEpoca = function ( a ) {
			return 'Época ' + a + '-' + String( ( a + 1 ) % 100 ).padStart( 2, '0' );
		};
		var lados = [ [ nomeEpoca( ano - 1 ), 'Época anterior', 'rb-jogo-vizinho--anterior' ], [ nomeEpoca( ano + 1 ), 'Época seguinte', 'rb-jogo-vizinho--seguinte' ] ];
		var vizinhasPedido = ano ? api.get( { action: 'query', titles: lados.map( function ( l ) {
			return l[ 0 ];
		} ).join( '|' ), formatversion: 2 } ).then( function ( r ) {
			var existe = {};
			( r.query && r.query.pages || [] ).forEach( function ( p ) {
				existe[ p.title ] = !p.missing;
			} );
			lados.forEach( function ( l ) {
				if ( existe[ l[ 0 ] ] ) {
					vizinhas.appendChild( el( 'a', { class: 'rb-jogo-vizinho ' + l[ 2 ], href: mw.util.getUrl( l[ 0 ] ) }, [
						el( 'span', { class: 'rb-jogo-vizinho__rotulo', text: l[ 1 ] } ),
						el( 'b', { class: 'rb-jogo-vizinho__placar', text: epocaBonita( l[ 0 ].replace( 'Época ', '' ) ) } )
					] ) );
				}
			} );
		} ) : null;

		return $.when(
			cargo( api, {
				tables: 'Jogos',
				fields: 'COUNT(*)=jogos,SUM(resultado="Vitória")=v,SUM(resultado="Empate")=e,SUM(resultado="Derrota")=d,SUM(golos_braga)=gm,SUM(golos_adversario)=gs',
				where: 'epoca=' + entreAspas( epoca ) + ' AND tipo="Oficial"', limit: 1
			} ),
			cargo( api, { tables: 'Jogadores', fields: 'titulos__full=t', where: 'titulos__full LIKE ' + entreAspas( '%' + epoca + '%' ), group_by: 'titulos__full', limit: 500 } ),
			vizinhasPedido
		).then( function ( tot, comTitulos ) {
			var s = tot[ 0 ] || {};
			var jogos = Number( s.jogos ) || 0;
			raiz.appendChild( barraNumeros( [
				[ String( jogos || '—' ), 'Jogos oficiais' ],
				[ String( Number( s.v ) || 0 ), 'Vitórias' ],
				[ String( Number( s.e ) || 0 ), 'Empates' ],
				[ String( Number( s.d ) || 0 ), 'Derrotas' ],
				[ jogos ? ( Number( s.gm ) || 0 ) + '–' + ( Number( s.gs ) || 0 ) : '—', 'Golos marcados e sofridos' ]
			] ) );
			raiz.appendChild( sep.barra );
			raiz.appendChild( corpo );
			abrir( seccoes.length ? seccoes[ 0 ][ 0 ] : '' );
			plantelEMarcadores( api, epoca, paineis );
			// títulos desta época, tal como estão nas fichas dos jogadores
			var vistos = {};
			var titulos = [];
			comTitulos.forEach( function ( linhaTitulos ) {
				lerTitulos( linhaTitulos.t ).forEach( function ( tt ) {
					if ( tt.epoca === epoca && !vistos[ tt.prova ] ) {
						vistos[ tt.prova ] = true;
						titulos.push( tt );
					}
				} );
			} );
			if ( titulos.length ) {
				conteudo.appendChild( titulosNoTopo( api, titulos, false ) );
			}
			descricao.textContent = jogos ? textoJogos( jogos ) + ' oficiais: ' + ( Number( s.v ) || 0 ) + ' vitórias, ' + ( Number( s.e ) || 0 ) + ' empates e ' +
				( Number( s.d ) || 0 ) + ' derrotas' + ( titulos.length ? '. ' + ( titulos.length === 1 ? 'Ganhou a ' : 'Ganhou: ' ) + titulos.map( function ( tt ) {
					return tt.prova;
				} ).join( ', ' ) + '.' : '.' ) : 'Ainda não há jogos oficiais registados nesta época.';
		} );
	}

	/* ------------------------------------------------------------------
	   26. Mostrar a página de uma só vez
	   O CSS deixa a página invisível enquanto o header, o footer e as
	   imagens não estão prontos, para não aparecer aos bocados. Aqui
	   mostra-se assim que tudo estiver carregado, ou ao fim de
	   LIMITE_ESPERA milissegundos, o que acontecer primeiro (se o
	   JavaScript falhar, o próprio CSS mostra a página ao fim de 3 s).
	   ------------------------------------------------------------------ */
	var LIMITE_ESPERA = 2000;

	function mostrarPagina( esperas ) {
		var mostrada = false;
		function mostrar() {
			if ( !mostrada ) {
				mostrada = true;
				document.body.classList.add( 'rb-pronto' );
			}
		}
		setTimeout( mostrar, LIMITE_ESPERA );
		// as imagens do conteúdo carregam já (sem esperar que se faça scroll até elas)
		var imagens = Array.prototype.filter.call( document.querySelectorAll( '#mw-content-text img' ), function ( img ) {
			if ( img.loading === 'lazy' ) {
				img.loading = 'eager';
			}
			return img.offsetParent !== null; // as que estão escondidas (outros destaques) não contam
		} );
		var fontes = document.fonts ? document.fonts.ready : Promise.resolve();
		Promise.all( esperas.concat( imagens.map( esperarImagem ), [ fontes ] ) ).then( mostrar, mostrar );
	}

	/* ------------------------------------------------------------------
	   27. Arranque (quando a página acabar de carregar)
	   ------------------------------------------------------------------ */
	mw.loader.using( [ 'mediawiki.util', 'mediawiki.user', 'mediawiki.api', 'mediawiki.Title' ] ).then( function () {
		$( function () {
			if ( mw.config.get( 'skin' ) !== 'vector-2022' ) {
				return; // só aplicamos no skin principal
			}
			var api = new mw.Api();
			forcarModoClaro();
			marcarSessao();
			criarHeader();
			criarFooter();
			criarPesquisas();
			registarVisita();
			criarSugestoes();
			trocarFavicon();
			criarCarrossel();
			var figuras = criarFiguras( api );
			criarNesteDia( api );
			criarAjuda( api );
			melhorarPesquisaCompleta( api );
			melhorarHistorico();
			var jogador = criarPaginaJogador( api );
			var jogo = criarPaginaJogo( api );
			var modalidade = criarPaginaModalidade( api );
			var paginaFiguras = criarPaginaFiguras( api );
			var treinador = criarPaginaTreinador( api );
			var epoca = criarPaginaEpoca( api );
			mostrarPagina( [ figuras, jogador, jogo, modalidade, paginaFiguras, treinador, epoca ] );
			// espera um instante para o Vector terminar de montar os seus menus
			setTimeout( desafixarMenus, 300 );
		} );
	} );
}() );


/* ===== Wiki Rubro-Branca (Equipa 3): formulários de contribuição ===== */

/*
 * Fotos enviadas pelos formulários (Page Forms) com a fila de aprovação (Moderation).
 * Quando um contribuidor envia uma imagem, o Moderation põe-na na fila e a janela de
 * envio do Page Forms não chega a escrever o nome da imagem no campo da foto.
 * Isto escreve o nome no campo e fecha a janela. A imagem e a página continuam
 * a ser aprovadas pelo administrador.
 */
( function () {
	function nomeDoFicheiro( doc ) {
		var destino = doc.querySelector( '[name="wpDestFile"]' );
		if ( destino && destino.value.trim() ) {
			return destino.value.trim();
		}
		var origem = doc.querySelector( '[name="wpUploadFile"]' );
		return origem && origem.value ? origem.value.split( /[\\/]/ ).pop() : '';
	}

	document.addEventListener( 'load', function ( e ) {
		var janela = e.target;
		if ( !janela || janela.tagName !== 'IFRAME' || !janela.classList.contains( 'popupform-innerdocument' ) ) {
			return;
		}
		var doc;
		try {
			doc = janela.contentDocument;
		} catch ( erro ) {
			return;
		}
		if ( !doc || !doc.body ) {
			return;
		}
		var texto = doc.body.textContent || '';
		if ( janela.dataset.wrbNome && /enviada para moderação|sent to moderation/i.test( texto ) ) {
			var campo = document.getElementById( janela.dataset.wrbCampo );
			if ( campo ) {
				$( campo ).val( janela.dataset.wrbNome.replace( /_/g, ' ' ) ).trigger( 'change' );
			}
			delete janela.dataset.wrbNome;
			$( '.popupform-close' ).trigger( 'click' );
			return;
		}
		var idCampo = doc.querySelector( '[name="pfInputID"]' );
		var formulario = idCampo && idCampo.form;
		if ( formulario ) {
			formulario.addEventListener( 'submit', function () {
				janela.dataset.wrbNome = nomeDoFicheiro( doc );
				janela.dataset.wrbCampo = idCampo.value;
			} );
		}
	}, true );
}() );

/*
 * Formulário do jogador: a linha «Total» da carreira (Predefinição:Total da carreira,
 * campos escondidos) copia os jogos e golos da infobox. Assim só se escrevem uma vez.
 */
$( function () {
	[ 'jogos', 'golos' ].forEach( function ( campo ) {
		var $infobox = $( '[name="Infobox Jogador[' + campo + ']"]' );
		var $total = $( '[name="Total da carreira[' + campo + ']"]' );
		if ( !$infobox.length || !$total.length ) {
			return;
		}
		function copiar() {
			$total.val( $infobox.filter( ':visible' ).val() || $infobox.val() );
		}
		copiar();
		$infobox.on( 'input change', copiar );
		$infobox.closest( 'form' ).on( 'submit', copiar );
	} );
} );

/* ---------------------------------------------------------------------
   28. Página Momentos (Categoria:Grandes Momentos)
   Lê a tabela Cargo GrandesMomentos (preenchida pela Predefinição:Grande
   Momento) e mostra um cartão por momento, do mais recente para o mais
   antigo, com filtros por tipo. Entram as páginas com a Predefinição:Grande
   Momento e as páginas (jogos, épocas, jogadores…) marcadas com
   a Predefinição:Ficha extra com momento=sim.
   --------------------------------------------------------------------- */
( function () {
	'use strict';

	var TIPOS = [ 'Jogo histórico', 'Conquista', 'Jogo dramático', 'Eleição', 'Gala', 'Outro' ];
	var MESES = [ 'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho',
		'agosto', 'setembro', 'outubro', 'novembro', 'dezembro' ];

	function el( tag, attrs, filhos ) {
		var e = document.createElement( tag );
		Object.keys( attrs || {} ).forEach( function ( k ) {
			if ( k === 'text' ) {
				e.textContent = attrs[ k ];
			} else {
				e.setAttribute( k, attrs[ k ] );
			}
		} );
		( filhos || [] ).forEach( function ( f ) {
			if ( f ) {
				e.appendChild( f );
			}
		} );
		return e;
	}

	// "2016-05-22" → "22 de maio de 2016"
	function dataPorExtenso( d ) {
		var p = /^(\d{4})-(\d{2})-(\d{2})/.exec( d || '' );
		return p ? Number( p[ 3 ] ) + ' de ' + MESES[ Number( p[ 2 ] ) - 1 ] + ' de ' + p[ 1 ] : '';
	}

	function cartao( m ) {
		var foto = el( 'div', { class: 'rb-momento__foto' } );
		if ( m.foto ) {
			foto.appendChild( el( 'img', {
				src: mw.util.getUrl( 'Special:FilePath/' + m.foto, { width: 640 } ),
				alt: '',
				loading: 'lazy'
			} ) );
		}
		var data = [ dataPorExtenso( m.data ), m.modalidade ].filter( Boolean ).join( ' · ' );
		return el( 'a', { class: 'rb-momento', href: mw.util.getUrl( m.pagina ) }, [
			foto,
			el( 'div', { class: 'rb-momento__corpo' }, [
				el( 'span', { class: 'rb-pp-rotulo', text: m.tipo || 'Grande momento' } ),
				el( 'h3', { class: 'rb-momento__titulo', text: m.titulo || m.pagina } ),
				data ? el( 'span', { class: 'rb-momento__data', text: data } ) : null,
				m.resumo ? el( 'p', { class: 'rb-momento__resumo', text: m.resumo } ) : null
			] )
		] );
	}

	function criar( caixa ) {
		var estado = { tipo: '' };
		var filtros = el( 'div', { class: 'rb-jog-filtros rb-figuras-filtros' } );
		var contagem = el( 'p', { class: 'rb-pesq-total' } );
		var grelha = el( 'div', { class: 'rb-momentos-grelha' } );
		var momentos = [];

		caixa.appendChild( el( 'div', { class: 'rb-figuras-barra rb-figuras-barra--segunda' }, [ filtros, contagem ] ) );
		caixa.appendChild( grelha );

		function mostrar() {
			filtros.querySelectorAll( 'button' ).forEach( function ( b ) {
				b.setAttribute( 'aria-pressed', b.dataset.tipo === estado.tipo ? 'true' : 'false' );
			} );
			var lista = momentos.filter( function ( m ) {
				return !estado.tipo || m.tipo === estado.tipo;
			} );
			grelha.textContent = '';
			contagem.textContent = lista.length === 1 ? '1 momento' : lista.length + ' momentos';
			if ( !lista.length ) {
				grelha.appendChild( el( 'p', {
					class: 'rb-momentos-vazio',
					text: momentos.length ? 'Ainda não há momentos deste tipo.' : 'Ainda não há momentos registados.'
				} ) );
				return;
			}
			lista.forEach( function ( m ) {
				grelha.appendChild( cartao( m ) );
			} );
		}

		[ '' ].concat( TIPOS ).forEach( function ( t ) {
			var b = el( 'button', { type: 'button', class: 'rb-filtro', 'data-tipo': t, text: t || 'Todos' } );
			b.addEventListener( 'click', function () {
				estado.tipo = t;
				mostrar();
			} );
			filtros.appendChild( b );
		} );

		new mw.Api().get( {
			action: 'cargoquery',
			tables: 'GrandesMomentos',
			fields: '_pageName=pagina,titulo,data,tipo,modalidade,foto,resumo',
			order_by: 'data DESC',
			limit: 500
		} ).then( function ( r ) {
			momentos = ( r.cargoquery || [] ).map( function ( x ) {
				return x.title;
			} );
		}, function () {
			momentos = [];   // tabela ainda sem dados: mostra só o aviso
		} ).always( mostrar );
	}

	mw.loader.using( [ 'mediawiki.api', 'mediawiki.util' ] ).then( function () {
		$( function () {
			var caixa = document.querySelector( '.rb-momentos-lista' );
			if ( caixa ) {
				criar( caixa );
			}
		} );
	} );
}() );

/* ---------------------------------------------------------------------
   29. O Clube: carrossel das modalidades
   Vai buscar os cartões da página Modalidades (Categoria:Modalidades do SC
   Braga), por isso mudar uma imagem ou juntar uma modalidade nessa página
   chega também aqui. Funciona como o carrossel das figuras da Página
   Principal: quatro cartões de cada vez, anda sozinho, tem setas dos lados
   e arrasta-se com o rato. A ligação "Ver todas as modalidades" passa para
   o cabeçalho da caixa.
   --------------------------------------------------------------------- */
( function () {
	'use strict';

	var PAGINA_MODALIDADES = 'Categoria:Modalidades do SC Braga';
	var INTERVALO = 6000;   // milissegundos entre cada avanço automático
	var SETA_ESQ = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="m15 18-6-6 6-6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>';
	var SETA_DIR = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="m9 18 6-6-6-6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>';

	function montar( caixa, cartoes ) {
		var faixa = document.createElement( 'div' );
		faixa.className = 'rb-clube-carrossel__faixa';
		cartoes.forEach( function ( c ) {
			faixa.appendChild( c );
		} );
		caixa.textContent = '';
		caixa.classList.add( 'rb-pp-carrossel' );
		caixa.appendChild( faixa );

		// uma "página" para o lado; no fim volta ao início (e ao contrário)
		function avancar( sentido ) {
			var fim = faixa.scrollLeft + faixa.clientWidth >= faixa.scrollWidth - 4;
			var inicio = faixa.scrollLeft <= 4;
			if ( sentido > 0 && fim ) {
				faixa.scrollTo( { left: 0, behavior: 'smooth' } );
			} else if ( sentido < 0 && inicio ) {
				faixa.scrollTo( { left: faixa.scrollWidth, behavior: 'smooth' } );
			} else {
				faixa.scrollBy( { left: sentido * faixa.clientWidth, behavior: 'smooth' } );
			}
		}

		// anda sozinho (para enquanto o rato está por cima ou o separador está escondido)
		var relogio = null;
		function reiniciar() {
			clearInterval( relogio );
			relogio = setInterval( function () {
				if ( !caixa.matches( ':hover' ) && !document.hidden ) {
					avancar( 1 );
				}
			}, INTERVALO );
		}

		[ [ -1, 'Modalidades anteriores', SETA_ESQ, 'rb-pp-carrossel__seta--esq' ],
			[ 1, 'Modalidades seguintes', SETA_DIR, 'rb-pp-carrossel__seta--dir' ] ].forEach( function ( s ) {
			var b = document.createElement( 'button' );
			b.type = 'button';
			b.className = 'rb-pp-seta rb-pp-carrossel__seta ' + s[ 3 ];
			b.setAttribute( 'aria-label', s[ 1 ] );
			b.innerHTML = s[ 2 ];
			b.addEventListener( 'click', function () {
				avancar( s[ 0 ] );
				reiniciar();
			} );
			caixa.appendChild( b );
		} );
		reiniciar();

		// arrastar com o rato (no telemóvel o dedo já faz deslizar)
		var arrasto = null;
		faixa.addEventListener( 'pointerdown', function ( e ) {
			if ( e.pointerType !== 'mouse' ) {
				return;
			}
			arrasto = { x: e.clientX, inicio: faixa.scrollLeft, moveu: false };
			faixa.classList.add( 'rb-clube-carrossel__faixa--a-arrastar' );
		} );
		window.addEventListener( 'pointermove', function ( e ) {
			if ( arrasto ) {
				var dx = e.clientX - arrasto.x;
				if ( Math.abs( dx ) > 4 ) {
					arrasto.moveu = true;
				}
				faixa.scrollLeft = arrasto.inicio - dx;
			}
		} );
		window.addEventListener( 'pointerup', function () {
			if ( arrasto ) {
				var primeiro = faixa.querySelector( '.rb-pp-modbloco' );
				var largura = primeiro ? primeiro.offsetWidth + 16 : faixa.clientWidth;
				faixa.classList.remove( 'rb-clube-carrossel__faixa--a-arrastar' );
				faixa.scrollTo( { left: Math.round( faixa.scrollLeft / largura ) * largura, behavior: 'smooth' } );
				faixa.dataset.arrastou = arrasto.moveu ? 'sim' : '';
				arrasto = null;
				reiniciar();
			}
		} );
		// um arrasto não abre a modalidade
		faixa.addEventListener( 'click', function ( e ) {
			if ( faixa.dataset.arrastou ) {
				e.preventDefault();
				faixa.dataset.arrastou = '';
			}
		}, true );
		faixa.addEventListener( 'dragstart', function ( e ) {
			e.preventDefault();
		} );
	}

	function criar( caixa ) {
		new mw.Api().get( {
			action: 'parse',
			page: PAGINA_MODALIDADES,
			prop: 'text',
			formatversion: 2
		} ).then( function ( r ) {
			var pagina = document.createElement( 'div' );
			pagina.innerHTML = r.parse.text;
			var cartoes = [].slice.call( pagina.querySelectorAll( '.rb-pp-modbloco' ) );
			if ( !cartoes.length ) {
				return;   // fica só a ligação escrita na página
			}
			var ver = caixa.querySelector( 'a' );
			var cartao = caixa.closest( '.rb-jog-cartao' );
			var cabecalho = cartao && cartao.querySelector( '.rb-jog-cartao__cabecalho' );
			if ( ver && cabecalho ) {
				ver.className = 'rb-clube-ver';
				cabecalho.appendChild( ver );
			}
			montar( caixa, cartoes );
		} );
	}

	mw.loader.using( [ 'mediawiki.api' ] ).then( function () {
		$( function () {
			var caixa = document.querySelector( '.rb-clube-carrossel' );
			if ( caixa ) {
				criar( caixa );
			}
		} );
	} );
}() );

/* Formulário do jogador: a época de cada linha dos «Totais por época» é obrigatória.
 * O campo é uma lista do Page Forms (como a das estatísticas), que não pode ser
 * marcada como obrigatória em linhas repetidas; a verificação entra na validação
 * do próprio Page Forms (hook pf.formValidation), com a mesma mensagem dos outros campos.
 */
mw.hook( 'pf.formValidation' ).add( function ( args ) {
	$( '#pfForm .multipleTemplateList .multipleTemplateInstance input[name^="Total da época["][name$="[epoca]"]' ).each( function () {
		var $campo = $( this );
		if ( !$.trim( $campo.val() ) ) {
			$campo.closest( '.comboboxSpan, .inputSpan' ).after(
				$( '<div>' ).addClass( 'errorMessage' ).text( mw.message( 'pf_blank_error' ).exists() ? mw.msg( 'pf_blank_error' ) : 'não pode estar em branco' )
			);
			args.numErrors += 1;
		}
	} );
} );