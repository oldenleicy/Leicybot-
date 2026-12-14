// modulos/rpg/dados/lotm_sequencias.js
// Universo 1 (LotM) — ganhos e identidade por sequência.
// Índice = patamar (0 = Sequência 9 ... 9 = Sequência 0).
// ganhos: pontos adicionados aos 4 atributos ao AVANÇAR para esse patamar.
// (Seq 9 = estado inicial; ganhos em 0 são ignorados pelo avanço.)
//
// Objetivo: fidelidade (ex.: Palhaço ganha agilidade/força, não só mente).

const S = {
  tolo: [
    { ganhos:{mente:2, espirito:1}, papel:'Observar, adivinhar e registrar; esconder o que você sabe.' , resumo:'Intuição espiritual e adivinhação.' }, // Seq9 Vidente
    { ganhos:{agilidade:2, forca:1, espirito:0}, papel:'Entreter e enganar; usar o corpo ágil e o controle para esconder o perigo.', resumo:'Corpo ágil, coordenação, acrobacia e truques.' }, // Seq8 Palhaço
    { ganhos:{agilidade:1, mente:1, espirito:1}, papel:'Resolver problemas com prestidigitação e feitiços práticos; parecer inofensivo.', resumo:'Prestidigitação, feitiços leves (chama, salto, suavização).' }, // Seq7 Mágico
    { ganhos:{mente:2, agilidade:1}, papel:'Virar outra pessoa; infiltrar sem ser notado.', resumo:'Metamorfose e atuação de disfarce.' }, // Seq6 Sem Rosto
    { ganhos:{espirito:2, mente:1}, papel:'Controlar fios e marionetes; agir por trás das cortinas.', resumo:'Controle de marionetes e fios espirituais.' }, // Seq5 Marionetista
    { ganhos:{mente:2, espirito:2}, papel:'Distorcer regras e pregar peças bizarras na realidade.', resumo:'Poderes bizarros e roubo de habilidades.' }, // Seq4
    { ganhos:{mente:2, espirito:2}, papel:'Manipular história e conhecimento antigo.', resumo:'Erudição e mistério antigo.' }, // Seq3
    { ganhos:{espirito:2, mente:2}, papel:'Realizar milagres e reescrever encontros.', resumo:'Milagres.' }, // Seq2
    { ganhos:{espirito:3, mente:2}, papel:'Conduzir mistérios e destinos.', resumo:'Domínio dos mistérios.' }, // Seq1
    { ganhos:{espirito:3, mente:2}, papel:'Encarnar o tolo que governa o mistério.', resumo:'Autoridade de O Tolo.' } // Seq0
  ],
  erro: [
    { ganhos:{agilidade:2, mente:1}, papel:'Roubar e abrir oportunidades sem ser pego.', resumo:'Mãos leves e percepção de falhas.' },
    { ganhos:{agilidade:1, mente:2}, papel:'Enganar com golpes e vigarices.', resumo:'Vigarice e manipulação social.' },
    { ganhos:{mente:2, espirito:1}, papel:'Roubar pensamentos/intenções e explorar brechas.', resumo:'Criptologia e leitura de falhas.' },
    { ganhos:{mente:1, agilidade:1, espirito:1}, papel:'Explorar regras para trapacear a realidade.', resumo:'Brechas de regras.' },
    { ganhos:{espirito:2, mente:1}, papel:'Roubar em sonhos e ações.', resumo:'Roubo avançado.' },
    { ganhos:{espirito:2, agilidade:1}, papel:'Parasitar e viver nas brechas.', resumo:'Parasitismo.' },
    { ganhos:{mente:2, espirito:2}, papel:'Enganar em escala maior.', resumo:'Engano de alto nível.' },
    { ganhos:{espirito:2, mente:2}, papel:'Trocar destinos.', resumo:'Troca de destino.' },
    { ganhos:{espirito:3, mente:2}, papel:'Ser o verme que corrói o tempo.', resumo:'Tempo/erro.' },
    { ganhos:{espirito:3, mente:2}, papel:'Encarnar o erro.', resumo:'Autoridade do Erro.' }
  ],
  porta: [
    { ganhos:{agilidade:1, mente:1, espirito:1}, papel:'Abrir portas e aprender truques; escapar.', resumo:'Aberturas e truques.' },
    { ganhos:{agilidade:2, mente:1}, papel:'Usar truques para infiltrar e fugir.', resumo:'Truques e mobilidade.' },
    { ganhos:{mente:2, espirito:1}, papel:'Ler estrelas e registrar fenômenos.', resumo:'Astrologia e registro.' },
    { ganhos:{mente:2, espirito:1}, papel:'Registrar e usar habilidades.', resumo:'Registro.' },
    { ganhos:{agilidade:2, espirito:1}, papel:'Viajar e atravessar espaços.', resumo:'Viagem.' },
    { ganhos:{espirito:2, mente:1}, papel:'Dominar segredos e portas.', resumo:'Segredos.' },
    { ganhos:{espirito:2, agilidade:2}, papel:'Andar por planos.', resumo:'Planos.' },
    { ganhos:{espirito:2, mente:2}, papel:'Caminhar entre estrelas.', resumo:'Caminho estelar.' },
    { ganhos:{espirito:3, mente:1}, papel:'Ser chave das estrelas.', resumo:'Chave.' },
    { ganhos:{espirito:3, agilidade:2}, papel:'Encarnar a Porta.', resumo:'Autoridade da Porta.' }
  ],
  visionario: [
    { ganhos:{mente:2, espirito:1}, papel:'Observar e ler pessoas sem interferir.', resumo:'Observação e leitura emocional.' },
    { ganhos:{mente:2, espirito:1}, papel:'Ler pensamentos superficiais.', resumo:'Telepatia.' },
    { ganhos:{mente:2, espirito:1}, papel:'Tratar e influenciar a mente.', resumo:'Psicologia.' },
    { ganhos:{mente:2, espirito:1}, papel:'Hipnotizar e plantar sugestões.', resumo:'Hipnose.' },
    { ganhos:{espirito:2, mente:1}, papel:'Entrar e guiar sonhos.', resumo:'Sonhos.' },
    { ganhos:{mente:2, espirito:2}, papel:'Manipular multidões e vontades.', resumo:'Manipulação.' },
    { ganhos:{mente:2, espirito:2}, papel:'Tecer sonhos coletivos.', resumo:'Tecelão de sonhos.' },
    { ganhos:{mente:3, espirito:1}, papel:'Discernir verdade.', resumo:'Discernimento.' },
    { ganhos:{mente:3, espirito:2}, papel:'Escrever a realidade como autor.', resumo:'Autor.' },
    { ganhos:{mente:3, espirito:2}, papel:'Encarnar o Visionário.', resumo:'Autoridade do Visionário.' }
  ],
  sol: [
    { ganhos:{espirito:2, mente:1}, papel:'Cantar e inspirar; trazer luz.', resumo:'Canto e luz.' },
    { ganhos:{espirito:2, forca:1}, papel:'Invocar luz para purificar.', resumo:'Luz purificadora.' },
    { ganhos:{espirito:2, forca:1}, papel:'Conduzir ritos e contratos sagrados.', resumo:'Sacerdócio solar.' },
    { ganhos:{mente:1, espirito:2}, papel:'Firmar contratos e autoridade.', resumo:'Notário.' },
    { ganhos:{espirito:2, forca:1}, papel:'Invocar luz santa em combate.', resumo:'Luz em combate.' },
    { ganhos:{forca:1, espirito:2}, papel:'Ser imune a sombras.', resumo:'Sem sombra.' },
    { ganhos:{espirito:2, mente:1}, papel:'Julgar e conduzir justiça.', resumo:'Justiça.' },
    { ganhos:{espirito:3, forca:1}, papel:'Buscar luz absoluta.', resumo:'Buscador.' },
    { ganhos:{espirito:3, forca:1}, papel:'Anjo de luz pura.', resumo:'Anjo branco.' },
    { ganhos:{espirito:3, forca:2}, papel:'Encarnar o Sol.', resumo:'Autoridade do Sol.' }
  ],
  tirano: [
    { ganhos:{forca:2, agilidade:1}, papel:'Lutar no mar e suportar tempestades.', resumo:'Corpo de marinheiro.' },
    { ganhos:{forca:2, agilidade:1}, papel:'Explodir em fúria e força.', resumo:'Fúria.' },
    { ganhos:{forca:1, agilidade:2}, papel:'Navegar e lutar em movimento.', resumo:'Navegação.' },
    { ganhos:{agilidade:2, espirito:1}, papel:'Controlar vento e equilíbrio.', resumo:'Vento.' },
    { ganhos:{espirito:2, forca:1}, papel:'Cantar com o mar e trovões.', resumo:'Canção do mar.' },
    { ganhos:{forca:2, espirito:2}, papel:'Trazer calamidade.', resumo:'Calamidade.' },
    { ganhos:{forca:2, espirito:2}, papel:'Comandar o mar.', resumo:'Rei do mar.' },
    { ganhos:{espirito:3, forca:1}, papel:'Ser calamidade viva.', resumo:'Calamidade.' },
    { ganhos:{espirito:3, forca:2}, papel:'Comandar trovões.', resumo:'Deus do trovão.' },
    { ganhos:{espirito:3, forca:2}, papel:'Encarnar o Tirano.', resumo:'Autoridade do Tirano.' }
  ],
  enforcado: [
    { ganhos:{espirito:2, mente:1}, papel:'Ouvir sussurros e aceitar segredos proibidos.', resumo:'Escuta secreta.' },
    { ganhos:{espirito:2, agilidade:1}, papel:'Escutar o oculto e agir nas sombras.', resumo:'Audição mística.' },
    { ganhos:{espirito:2, mente:1}, papel:'Praticar ascese sombria.', resumo:'Ascetismo.' },
    { ganhos:{espirito:2, mente:1}, papel:'Falar pela carne corrompida e pastorear.', resumo:'Pastor.' },
    { ganhos:{espirito:2, forca:1}, papel:'Pastorear sombras e almas.', resumo:'Pastoreio.' },
    { ganhos:{forca:1, espirito:2}, papel:'Ser cavaleiro profano.', resumo:'Cavaleiro negro.' },
    { ganhos:{espirito:2, mente:2}, papel:'Servir a trindade profana.', resumo:'Templário.' },
    { ganhos:{espirito:3, mente:1}, papel:'Presidir corrupção.', resumo:'Presbítero.' },
    { ganhos:{espirito:3, mente:1}, papel:'Anjo sombrio.', resumo:'Anjo sombrio.' },
    { ganhos:{espirito:3, mente:2}, papel:'Encarnar o Enforcado.', resumo:'Autoridade do Enforcado.' }
  ],
  torre_branca: [
    { ganhos:{mente:2, espirito:1}, papel:'Ler, aprender e acumular conhecimento.', resumo:'Leitura.' },
    { ganhos:{mente:2, agilidade:1}, papel:'Raciocinar e deduzir sob pressão.', resumo:'Raciocínio.' },
    { ganhos:{mente:2, agilidade:1}, papel:'Investigar pistas e resolver casos.', resumo:'Detetive.' },
    { ganhos:{mente:3}, papel:'Dominar vários campos.', resumo:'Polímata.' },
    { ganhos:{mente:2, espirito:1}, papel:'Usar misticismo com método.', resumo:'Misticismo.' },
    { ganhos:{mente:2, espirito:2}, papel:'Prever e calcular.', resumo:'Profecia.' },
    { ganhos:{mente:3, espirito:1}, papel:'Conhecer profundamente.', resumo:'Cognoscente.' },
    { ganhos:{mente:3, espirito:2}, papel:'Sabedoria angelical.', resumo:'Anjo da sabedoria.' },
    { ganhos:{mente:4}, papel:'Ver quase tudo.', resumo:'Onisciência.' },
    { ganhos:{mente:4, espirito:1}, papel:'Encarnar a Torre Branca.', resumo:'Autoridade da Torre Branca.' }
  ],
  trevas: [
    { ganhos:{espirito:2, mente:1}, papel:'Vigiar a noite sem dormir.', resumo:'Vigília.' },
    { ganhos:{mente:1, espirito:2}, papel:'Usar poesia e calma noturna.', resumo:'Poeta.' },
    { ganhos:{espirito:2, mente:1}, papel:'Entrar em pesadelos.', resumo:'Pesadelo.' },
    { ganhos:{espirito:2, mente:1}, papel:'Acalmar almas.', resumo:'Apaziguador.' },
    { ganhos:{espirito:2, mente:1}, papel:'Guiar espíritos.', resumo:'Bruxo espiritual.' },
    { ganhos:{espirito:2, agilidade:1}, papel:'Vigiar e caçar na noite.', resumo:'Vigia noturno.' },
    { ganhos:{espirito:3, mente:1}, papel:'Espalhar horror.', resumo:'Horror.' },
    { ganhos:{espirito:3, mente:1}, papel:'Servir ocultação.', resumo:'Ocultação.' },
    { ganhos:{espirito:3, mente:2}, papel:'Cavaleiro do infortúnio.', resumo:'Infortúnio.' },
    { ganhos:{espirito:3, mente:2}, papel:'Encarnar a Escuridão.', resumo:'Autoridade da Escuridão.' }
  ],
  morte: [
    { ganhos:{espirito:2, forca:1}, papel:'Lidar com cadáveres e morte.', resumo:'Coletor.' },
    { ganhos:{forca:1, espirito:2}, papel:'Cavar e resistir à morte.', resumo:'Coveiro.' },
    { ganhos:{espirito:2, mente:1}, papel:'Falar com espíritos.', resumo:'Médium.' },
    { ganhos:{espirito:2, mente:1}, papel:'Guiar espíritos.', resumo:'Guia.' },
    { ganhos:{espirito:2, forca:1}, papel:'Abrir portas da morte.', resumo:'Porteiro.' },
    { ganhos:{espirito:2, forca:1}, papel:'Resistir à morte.', resumo:'Imorredouro.' },
    { ganhos:{espirito:3, mente:1}, papel:'Conduzir mortos.', resumo:'Barqueiro.' },
    { ganhos:{espirito:3, mente:1}, papel:'Consul da morte.', resumo:'Consul.' },
    { ganhos:{espirito:3, forca:1}, papel:'Imperador pálido.', resumo:'Imperador.' },
    { ganhos:{espirito:3, forca:2}, papel:'Encarnar a Morte.', resumo:'Autoridade da Morte.' }
  ],
  gigante: [
    { ganhos:{forca:2, agilidade:1}, papel:'Treinar corpo e combate.', resumo:'Guerreiro.' },
    { ganhos:{forca:2, agilidade:1}, papel:'Lutar com punhos e resistência.', resumo:'Pugilista.' },
    { ganhos:{forca:2, agilidade:1}, papel:'Dominar armas.', resumo:'Mestre de armas.' },
    { ganhos:{forca:2, espirito:1}, papel:'Defender com luz e honra.', resumo:'Paladino.' },
    { ganhos:{forca:2, espirito:1}, papel:'Proteger aliados.', resumo:'Guardião.' },
    { ganhos:{forca:2, espirito:1}, papel:'Caçar demônios.', resumo:'Caçador de demônios.' },
    { ganhos:{forca:2, agilidade:1}, papel:'Cavaleiro de prata.', resumo:'Cavaleiro.' },
    { ganhos:{forca:3, espirito:1}, papel:'Glória em batalha.', resumo:'Glória.' },
    { ganhos:{forca:3, espirito:2}, papel:'Mão de deus.', resumo:'Mão de Deus.' },
    { ganhos:{forca:4, espirito:1}, papel:'Encarnar o Gigante do Crepúsculo.', resumo:'Autoridade do Gigante.' }
  ],
  demonessa: [
    { ganhos:{agilidade:2, mente:1}, papel:'Matar com precisão e furtividade.', resumo:'Assassino.' },
    { ganhos:{mente:2, agilidade:1}, papel:'Instigar conflitos.', resumo:'Instigador.' },
    { ganhos:{mente:1, espirito:1, agilidade:1}, papel:'Usar feitiços e venenos.', resumo:'Bruxa.' },
    { ganhos:{agilidade:2, mente:1}, papel:'Encantar e afligir.', resumo:'Prazer.' },
    { ganhos:{mente:2, espirito:1}, papel:'Causar aflição.', resumo:'Aflição.' },
    { ganhos:{espirito:2, mente:1}, papel:'Trazer desespero.', resumo:'Desespero.' },
    { ganhos:{mente:2, espirito:2}, papel:'Imutável e cruel.', resumo:'Eterna juventude.' },
    { ganhos:{espirito:2, mente:2}, papel:'Catástrofe.', resumo:'Catástrofe.' },
    { ganhos:{espirito:3, mente:2}, papel:'Apocalipse.', resumo:'Apocalipse.' },
    { ganhos:{espirito:3, mente:2}, papel:'Encarnar a Demônia.', resumo:'Autoridade da Demônia.' }
  ],
  sacerdote_vermelho: [
    { ganhos:{forca:2, agilidade:1}, papel:'Caçar e sobreviver.', resumo:'Caçador.' },
    { ganhos:{mente:1, agilidade:1, forca:1}, papel:'Provocar e atrair inimigos.', resumo:'Provocador.' },
    { ganhos:{forca:1, espirito:2}, papel:'Usar fogo.', resumo:'Piromaníaco.' },
    { ganhos:{mente:2, espirito:1}, papel:'Conspirar.', resumo:'Conspirador.' },
    { ganhos:{forca:2, espirito:1}, papel:'Ceifar em massa.', resumo:'Ceifador.' },
    { ganhos:{forca:2, espirito:1}, papel:'Guerra e comando.', resumo:'Cavaleiro de guerra.' },
    { ganhos:{forca:2, mente:1}, papel:'Comandar guerra.', resumo:'Bispo da guerra.' },
    { ganhos:{espirito:3, forca:1}, papel:'Controlar clima.', resumo:'Clima.' },
    { ganhos:{forca:3, espirito:2}, papel:'Conquistar.', resumo:'Conquistador.' },
    { ganhos:{forca:3, espirito:2}, papel:'Encarnar o Sacerdote Vermelho.', resumo:'Autoridade do Sacerdote Vermelho.' }
  ],
  eremita: [
    { ganhos:{mente:2, espirito:1}, papel:'Estudar oculto e mistérios.', resumo:'Espreitador.' },
    { ganhos:{mente:1, agilidade:1, espirito:1}, papel:'Combinar estudo e combate.', resumo:'Combate místico.' },
    { ganhos:{mente:2, espirito:1}, papel:'Lançar feitiços.', resumo:'Bruxo.' },
    { ganhos:{mente:2, espirito:1}, papel:'Usar pergaminhos.', resumo:'Pergaminhos.' },
    { ganhos:{mente:2, espirito:1}, papel:'Ler constelações.', resumo:'Constelações.' },
    { ganhos:{mente:2, espirito:2}, papel:'Misticismo avançado.', resumo:'Misticólogo.' },
    { ganhos:{mente:3, espirito:1}, papel:'Clarividência.', resumo:'Clarividente.' },
    { ganhos:{mente:3, espirito:2}, papel:'Sabedoria.', resumo:'Sábio.' },
    { ganhos:{mente:4, espirito:1}, papel:'Imperador do conhecimento.', resumo:'Imperador.' },
    { ganhos:{mente:4, espirito:1}, papel:'Encarnar o Eremita.', resumo:'Autoridade do Eremita.' }
  ],
  paragono: [
    { ganhos:{mente:2, agilidade:1}, papel:'Construir e entender mecanismos.', resumo:'Artesão.' },
    { ganhos:{mente:2, agilidade:1}, papel:'Avaliar e reparar.', resumo:'Avaliador.' },
    { ganhos:{mente:2, agilidade:1}, papel:'Engenharia mecânica.', resumo:'Engenheiro.' },
    { ganhos:{mente:2, espirito:1}, papel:'Inventar.', resumo:'Artífice.' },
    { ganhos:{mente:2, espirito:1}, papel:'Criar maravilhas.', resumo:'Astrônomo/artefatos.' },
    { ganhos:{mente:3, espirito:1}, papel:'Alquimia e ciência.', resumo:'Alquimista.' },
    { ganhos:{mente:3, espirito:1}, papel:'Mestre arcano da ciência.', resumo:'Arcanista.' },
    { ganhos:{mente:3, espirito:2}, papel:'Iluminação.', resumo:'Iluminador.' },
    { ganhos:{mente:4, espirito:1}, papel:'Conhecimento divino técnico.', resumo:'Conhecimento.' },
    { ganhos:{mente:4, espirito:1}, papel:'Encarnar o Paragon.', resumo:'Autoridade do Paragon.' }
  ],
  roda: [
    { ganhos:{agilidade:1, mente:1, espirito:1}, papel:'Aceitar e ler sorte.', resumo:'Monstro.' },
    { ganhos:{agilidade:2, mente:1}, papel:'Usar sorte e máquinas.', resumo:'Robô/sorte.' },
    { ganhos:{agilidade:1, mente:1, espirito:1}, papel:'Manipular azar.', resumo:'Azarado.' },
    { ganhos:{espirito:2, mente:1}, papel:'Vencedor por acaso.', resumo:'Vencedor.' },
    { ganhos:{espirito:2, agilidade:1}, papel:'Manipular calamidade.', resumo:'Calamidade.' },
    { ganhos:{espirito:2, mente:1}, papel:'Pastor da sorte.', resumo:'Pastor.' },
    { ganhos:{espirito:2, mente:2}, papel:'Sorte em escala.', resumo:'Gigante da sorte.' },
    { ganhos:{espirito:3, mente:1}, papel:'Serpente do destino.', resumo:'Destino.' },
    { ganhos:{espirito:3, mente:2}, papel:'Anjo do destino.', resumo:'Anjo.' },
    { ganhos:{espirito:3, mente:2}, papel:'Encarnar a Roda da Fortuna.', resumo:'Autoridade da Roda.' }
  ],
  lua: [
    { ganhos:{espirito:2, mente:1}, papel:'Preparar poções e curar.', resumo:'Boticário.' },
    { ganhos:{espirito:1, mente:1, agilidade:1}, papel:'Domar feras.', resumo:'Domador.' },
    { ganhos:{espirito:2, mente:1}, papel:'Vampiro e rituais.', resumo:'Vampiro.' },
    { ganhos:{espirito:2, mente:1}, papel:'Encantar e manipular.', resumo:'Encantador.' },
    { ganhos:{espirito:2, mente:1}, papel:'Controlar espíritos e mortos.', resumo:'Xamã.' },
    { ganhos:{espirito:3, mente:1}, papel:'Sumo sacerdote.', resumo:'Sacerdote.' },
    { ganhos:{espirito:3, mente:1}, papel:'Invocar vida.', resumo:'Invocador.' },
    { ganhos:{espirito:3, mente:2}, papel:'Criar beleza/vida.', resumo:'Criador.' },
    { ganhos:{espirito:3, mente:2}, papel:'Beleza divina.', resumo:'Deusa.' },
    { ganhos:{espirito:3, mente:2}, papel:'Encarnar a Lua.', resumo:'Autoridade da Lua.' }
  ],
  mae: [
    { ganhos:{espirito:1, mente:1, forca:1}, papel:'Cultivar e cuidar da vida.', resumo:'Cultivador.' },
    { ganhos:{mente:1, espirito:1, agilidade:1}, papel:'Curar com medicina.', resumo:'Médico.' },
    { ganhos:{espirito:2, mente:1}, papel:'Colher e preparar.', resumo:'Colheita.' },
    { ganhos:{espirito:2, mente:1}, papel:'Bioquímica.', resumo:'Bioquímico.' },
    { ganhos:{espirito:2, mente:1}, papel:'Druida.', resumo:'Druida.' },
    { ganhos:{espirito:2, forca:1}, papel:'Bardo da natureza.', resumo:'Bardo clássico.' },
    { ganhos:{espirito:3, mente:1}, papel:'Criar vida.', resumo:'Matriz.' },
    { ganhos:{espirito:3, mente:2}, papel:'Desolação e vida.', resumo:'Desolada.' },
    { ganhos:{espirito:3, mente:2}, papel:'Deusa da origem.', resumo:'Origem.' },
    { ganhos:{espirito:3, mente:2}, papel:'Encarnar a Mãe.', resumo:'Autoridade da Mãe.' }
  ],
  acorrentado: [
    { ganhos:{forca:2, agilidade:1}, papel:'Lutar com ferocidade contida.', resumo:'Prisioneiro.' },
    { ganhos:{forca:2, agilidade:1}, papel:'Enlouquecer e rasgar.', resumo:'Lunático.' },
    { ganhos:{forca:2, espirito:1}, papel:'Lobisomem.', resumo:'Lobisomem.' },
    { ganhos:{forca:2, espirito:1}, papel:'Zumbi/controle.', resumo:'Zumbi.' },
    { ganhos:{espirito:2, forca:1}, papel:'Marionete viva.', resumo:'Fantoche.' },
    { ganhos:{forca:2, espirito:2}, papel:'Silencioso e letal.', resumo:'Silencioso.' },
    { ganhos:{espirito:2, forca:2}, papel:'Punir e amaldiçoar.', resumo:'Punidor.' },
    { ganhos:{espirito:3, forca:2}, papel:'Anjo.', resumo:'Anjo.' },
    { ganhos:{espirito:3, forca:2}, papel:'Abominação.', resumo:'Abominação.' },
    { ganhos:{espirito:3, forca:2}, papel:'Encarnar o Acorrentado.', resumo:'Autoridade do Acorrentado.' }
  ],
  abismo: [
    { ganhos:{forca:2, agilidade:1}, papel:'Lutar sujo e sobreviver.', resumo:'Criminoso.' },
    { ganhos:{forca:2, mente:1}, papel:'Matar com frieza.', resumo:'Assassino serial.' },
    { ganhos:{forca:2, espirito:1}, papel:'Diabo.', resumo:'Diabo.' },
    { ganhos:{espirito:2, forca:1}, papel:'Desejo e corrupção.', resumo:'Desejo.' },
    { ganhos:{espirito:2, forca:1}, papel:'Demônio.', resumo:'Demônio.' },
    { ganhos:{espirito:2, forca:2}, papel:'Apóstolo.', resumo:'Apóstolo.' },
    { ganhos:{espirito:3, forca:1}, papel:'Demônio maior.', resumo:'Demônio maior.' },
    { ganhos:{espirito:3, forca:2}, papel:'Suserano.', resumo:'Suserano.' },
    { ganhos:{espirito:3, forca:2}, papel:'Corpo do diabo.', resumo:'Diabo.' },
    { ganhos:{espirito:3, forca:2}, papel:'Encarnar o Abismo.', resumo:'Autoridade do Abismo.' }
  ],
  imperador_negro: [
    { ganhos:{mente:2, agilidade:1}, papel:'Advogar, torcer regras.', resumo:'Advogado.' },
    { ganhos:{mente:2, agilidade:1}, papel:'Subornar e trapacear.', resumo:'Bárbaro/negociador.' },
    { ganhos:{mente:2, espirito:1}, papel:'Corromper regras.', resumo:'Barão.' },
    { ganhos:{mente:2, espirito:1}, papel:'Manipular ordem.', resumo:'Manipulador.' },
    { ganhos:{mente:2, espirito:1}, papel:'Distorcer.', resumo:'Distorcionista.' },
    { ganhos:{mente:2, espirito:2}, papel:'Explorar brechas.', resumo:'Explorador de brechas.' },
    { ganhos:{mente:3, espirito:1}, papel:'Conde.', resumo:'Conde.' },
    { ganhos:{mente:3, espirito:2}, papel:'Duke.', resumo:'Duque.' },
    { ganhos:{mente:3, espirito:2}, papel:'Príncipe.', resumo:'Príncipe.' },
    { ganhos:{mente:3, espirito:2}, papel:'Encarnar o Imperador Negro.', resumo:'Autoridade do Imperador Negro.' }
  ],
  justiceiro: [
    { ganhos:{forca:1, agilidade:1, mente:1}, papel:'Patrulhar e prender.', resumo:'Árbitro.' },
    { ganhos:{forca:2, agilidade:1}, papel:'Caçar criminosos.', resumo:'Xerife.' },
    { ganhos:{mente:1, espirito:1, forca:1}, papel:'Interrogar.', resumo:'Interrogador.' },
    { ganhos:{mente:2, espirito:1}, papel:'Julgar.', resumo:'Juiz.' },
    { ganhos:{espirito:2, mente:1}, papel:'Punir com poder.', resumo:'Paladino.' },
    { ganhos:{espirito:2, forca:1}, papel:'Executor.', resumo:'Executor.' },
    { ganhos:{mente:2, espirito:2}, papel:'Ordem.', resumo:'Cavaleiro da ordem.' },
    { ganhos:{espirito:3, mente:1}, papel:'Imperador da ordem.', resumo:'Imperador.' },
    { ganhos:{espirito:3, mente:2}, papel:'Mão da ordem.', resumo:'Mão da ordem.' },
    { ganhos:{espirito:3, mente:2}, papel:'Encarnar o Justiceiro.', resumo:'Autoridade do Justiceiro.' }
  ]
};

module.exports = S;
