/**
 * Lista inicial do dicionário (RF-08.4). A migração 0042 atualiza o banco. "Restaurar lista inicial" devolve as que faltam.
 * Formato de cada linha: `palavra ; dica ; proibida1, …, proibida5` (RF-08.2).
 */

import { parseBulkText, type DictionaryEntry } from './dictionary';

const SEED_TEXT = `
# Animais
Cachorro ; Visita ; latir, osso, coleira, estimação, rabo
Gato ; Janela ; miar, rato, felino, bigode, ronronar
Cavalo ; Desfile ; sela, galopar, crina, fazenda, ferradura
Vaca ; Sino ; leite, mugir, boi, pasto, queijo
Galinha ; Despertador ; ovo, pena, cacarejar, quintal, granja
Porco ; Cofrinho ; chiqueiro, bacon, focinho, lama, rosa
Leão ; Constelação ; rei, selva, rugir, juba, rugido
Elefante ; Memória ; tromba, marfim, orelha, grande, África
Girafa ; Mirante ; pescoço, manchas, savana, altura, alta
Macaco ; Travessura ; banana, pular, primata, galho, árvore
Jacaré ; Margem ; dentes, rio, réptil, pântano, crocodilo
Tubarão ; Alerta ; mar, dentes, peixe, barbatana, ataque
Baleia ; Canto ; azul, mamífero, jato, oceano, gigante
Golfinho ; Resgate ; mar, nadar, sorriso, esperto, salto
Tartaruga ; Paciência ; casco, lenta, ovos, devagar, verde
Coelho ; Cartola ; cenoura, pular, páscoa, orelhas, branco
Papagaio ; Conversa ; falar, penas, verde, colorido, bico
Coruja ; Formatura ; olhos, piar, sábia, noite, ave
Abelha ; Jardim ; mel, picada, colmeia, flor, enxame
Formiga ; Organização ; pequena, formigueiro, açúcar, trabalho, fila
Borboleta ; Transformação ; asas, lagarta, casulo, jardim, voar
Cobra ; Renovação ; veneno, réptil, picada, rastejar, serpente
Sapo ; Concerto ; pular, verde, princesa, lagoa, coaxar
Pinguim ; Elegância ; frio, polo, Antártida, gelo, ave
Urso ; Inverno ; mel, floresta, pelúcia, hibernar, pardo
Lobo ; Companhia ; uivar, lua, chapeuzinho, matilha, uivo
Tatu ; Defesa ; casco, cavar, buraco, bola, toca
Capivara ; Parque ; roedor, grande, Curitiba, rio, lago
Onça ; Velocidade ; felino, Pantanal, caçar, pintada, pintas
Bicho-preguiça ; Descanso ; árvore, dormir, garras, lento, pendurado
Tigre ; Silêncio ; listras, felino, laranja, selva, garras
Zebra ; Travessia ; listras, preto, branco, cavalo, África
Rinoceronte ; Armadura ; chifre, África, grande, pele, pesado
Hipopótamo ; Banho ; boca, rio, África, pesado, dentes
Camelo ; Viagem ; deserto, corcova, areia, água, dromedário
Canguru ; Transporte ; bolsa, Austrália, pular, filhote, salto
Coala ; Abraço ; Austrália, eucalipto, árvore, cinza, dormir
Panda ; Contraste ; bambu, urso, China, preto, branco
Raposa ; Estratégia ; astuta, laranja, rabo, galinha, floresta
Esquilo ; Reserva ; nozes, árvore, cauda, roedor, castanha
Rato ; Laboratório ; queijo, roedor, cinza, gato, ratoeira
Hamster ; Exercício ; roda, gaiola, roedor, pequeno, bochecha
Morcego ; Eco ; noite, voar, vampiro, caverna, sangue
Ovelha ; Inverno ; lã, rebanho, carneiro, branca, fazenda
Cabra ; Altura ; leite, bode, chifre, queijo, montanha
Burro ; Teimosia ; carga, jumento, orelha, cavalo, carroça
Búfalo ; Mussarela ; boi, chifre, preto, leite, manada
Boi ; Trabalho ; vaca, chifre, pasto, carne, fazenda
Veado ; Estrada ; chifre, floresta, Bambi, correr, cervo
Anta ; Apelido ; focinho, floresta, grande, mamífero, tromba
Tamanduá ; Limpeza ; formiga, língua, focinho, cupim, bandeira
Gambá ; Defesa ; cheiro, fedor, rabo, preto, branco
Porco-espinho ; Distância ; espinhos, defesa, agulha, ouriço, roedor
Lontra ; Brincadeira ; rio, pedra, água, peixe, nadar
Foca ; Espetáculo ; mar, gelo, bola, bigode, nadadeira
Leão-marinho ; Praia ; foca, bigode, mar, nadadeira, peixe
Orca ; Grupo ; baleia, preto, branco, mar, assassina
Polvo ; Disfarce ; tentáculos, oito, mar, tinta, braços
Lula ; Escrita ; tinta, mar, tentáculos, anéis, frita
Camarão ; Aperitivo ; mar, rosa, casca, pequeno, peixe
Caranguejo ; Direção ; pinça, lado, mangue, praia, patas
Lagosta ; Luxo ; mar, vermelha, pinça, crustáceo, restaurante
Estrela-do-mar ; Decoração ; cinco, praia, pontas, oceano, areia
Água-viva ; Cuidado ; queimar, mar, transparente, tentáculos, praia
Cavalo-marinho ; Paternidade ; peixe, mar, cauda, cavalo, água
Sardinha ; Aperto ; lata, peixe, óleo, mar, cardume
Atum ; Lanche ; peixe, lata, sushi, mar, patê
Salmão ; Retorno ; rosa, peixe, sushi, rio, nadar
Baiacu ; Surpresa ; inflar, peixe, bola, veneno, espinho
Piranha ; Reputação ; dentes, rio, peixe, carne, morder
Arraia ; Tapete ; mar, ferrão, cauda, peixe, achatada
Enguia ; Energia ; choque, peixe, cobra, elétrica, água
Pato ; Infância ; lago, bico, nadar, pena, quá
Ganso ; Guarda ; pescoço, pato, branco, lago, bico
Cisne ; Balé ; branco, lago, pescoço, elegante, ave
Flamingo ; Equilíbrio ; rosa, perna, ave, lago, bico
Avestruz ; Corrida ; cabeça, areia, ovo, ave, grande
Pavão ; Exibição ; cauda, penas, colorido, abrir, ave
Tucano ; Floresta ; bico, colorido, ave, preto, fruta
Arara ; Dupla ; azul, papagaio, penas, colorida, ave
Beija-flor ; Visita ; néctar, asas, pequeno, bico, flor
Pombo ; Mensagem ; praça, cidade, voar, milho, ave
Galinha-d’angola ; Estampa ; pintas, ave, preta, branca, fazenda
Galo ; Amanhecer ; cantar, galinha, crista, manhã, fazenda
Peru ; Ceia ; Natal, ave, assado, festa, pena
Águia ; Precisão ; visão, voar, garras, ave, rapina
Urubu ; Limpeza ; carniça, preto, lixo, ave, voar
Gaivota ; Porto ; mar, praia, ave, branca, peixe
Canário ; Música ; amarelo, cantar, gaiola, passarinho, bico
Grilo ; Noite ; verde, pular, inseto, som, antena
Mosquito ; Verão ; picada, dengue, sangue, pernilongo, inseto
Mosca ; Almoço ; lixo, voar, inseto, asa, sujeira
Barata ; Surpresa ; chinelo, esgoto, inseto, medo, cozinha
Joaninha ; Sorte ; vermelha, bolinhas, inseto, preto, asas
Vaga-lume ; Noite ; luz, brilho, inseto, escuro, voar
Aranha ; Engenharia ; teia, oito, patas, veneno, inseto
Escorpião ; Signo ; veneno, ferrão, cauda, pinça, picada
Caracol ; Mudança ; concha, lento, lesma, jardim, baba
Minhoca ; Chuva ; terra, isca, pesca, verme, solo
Lagartixa ; Parede ; cauda, inseto, réptil, casa, teto

# Comidas
Pizza ; Reunião ; queijo, massa, forno, fatia, redonda
Feijoada ; Confraternização ; feijão, porco, laranja, sábado, linguiça
Brigadeiro ; Enrolado ; chocolate, granulado, doce, festa, leite
Pão de queijo ; Estrada ; lanche, forno, polvilho, mineiro, Minas
Coxinha ; Ponta ; frango, massa, frito, salgado, recheio
Pastel ; Domingo ; massa, frito, recheio, feira, óleo
Pipoca ; Intervalo ; milho, estourar, manteiga, cinema, panela
Sorvete ; Passeio ; casquinha, verão, sabor, gelado, leite
Hambúrguer ; Combo ; pão, carne, queijo, lanche, molho
Açaí ; Energia ; roxo, granola, fruta, tigela, banana
Churrasco ; Fumaça ; carne, espeto, brasa, domingo, carvão
Lasanha ; Família ; massa, molho, queijo, camadas, carne
Arroz ; Casamento ; feijão, panela, grão, branco, cozinhar
Ovo frito ; Estalo ; gema, frigideira, galinha, óleo, clara
Bolo de cenoura ; Lanche ; chocolate, laranja, forno, cobertura, massa
Tapioca ; Dobradura ; mandioca, goma, recheio, nordeste, frigideira
Paçoca ; Farelo ; amendoim, doce, rolha, junina, festa
Pamonha ; Embrulho ; palha, doce, curau, milho, festa
Acarajé ; Tabuleiro ; dendê, feijão, camarão, bahia, frito
Cuscuz ; Manhã ; milho, flocos, nordeste, vapor, farinha
Macarrão ; Domingo ; massa, italiano, espaguete, molho, garfo
Sushi ; Esteira ; arroz, peixe, cru, japonês, algas
Banana ; Vitamina ; macaco, casca, fruta, amarela, cacho
Melancia ; Piquenique ; vermelha, sementes, verde, verão, água
Abacaxi ; Trabalho ; amarelo, espinhos, azedo, coroa, fruta
Chocolate ; Presente ; doce, barra, páscoa, cacau, leite
Café ; Pausa ; xícara, preto, cafeína, manhã, açúcar
Bolacha ; Intervalo ; biscoito, recheio, crocante, pacote, doce
Salada ; Entrada ; alface, tomate, dieta, verde, folha
Batata frita ; Porção ; palito, óleo, ketchup, crocante, fritura
Feijão ; Dupla ; arroz, caldo, preto, grão, panela
Farofa ; Acompanhamento ; farinha, churrasco, mandioca, seca, bacon
Purê ; Conforto ; batata, amassar, leite, manteiga, cremoso
Estrogonofe ; Almoço ; creme, frango, carne, arroz, palha
Omelete ; Improviso ; ovo, frigideira, queijo, bater, fritar
Panqueca ; Rolinho ; massa, molho, recheio, carne, frigideira
Ravioli ; Envelope ; massa, recheio, italiano, molho, queijo
Nhoque ; Sorte ; batata, massa, molho, Itália, bolinha
Risoto ; Paciência ; arroz, queijo, italiano, caldo, cremoso
Sopa ; Inverno ; caldo, colher, legumes, quente, panela
Canja ; Recuperação ; galinha, sopa, arroz, caldo, frango
Escondidinho ; Surpresa ; purê, carne, mandioca, queijo, forno
Moqueca ; Litoral ; peixe, Bahia, dendê, coco, panela
Bacalhau ; Páscoa ; peixe, sal, Portugal, batata, bolinho
Sardinha assada ; Brasa ; peixe, mar, espinha, grelha, limão
Frango assado ; Domingo ; padaria, forno, galeto, batata, carne
Bife à milanesa ; Crocância ; carne, empanado, farinha, ovo, fritar
Almôndega ; Redonda ; carne, molho, macarrão, bolinha, moída
Linguiça ; Espiral ; churrasco, porco, salsicha, carne, brasa
Bacon ; Estalo ; porco, gordura, fatia, frito, defumado
Costela ; Paciência ; osso, carne, churrasco, boi, assada
Picanha ; Festa ; churrasco, carne, gordura, boi, espeto
Cachorro-quente ; Estádio ; salsicha, pão, molho, milho, batata
Misto-quente ; Intervalo ; pão, queijo, presunto, chapa, lanche
Sanduíche natural ; Viagem ; pão, frango, alface, maionese, lanche
Empada ; Migalhas ; massa, frango, salgado, recheio, palmito
Esfiha ; Encomenda ; árabe, carne, aberta, massa, queijo
Quibe ; Formato ; carne, trigo, frito, árabe, hortelã
Croquete ; Coquetel ; salgado, carne, frito, massa, empanado
Bolinho de chuva ; Infância ; açúcar, canela, massa, frito, café
Pão francês ; Amanhecer ; padaria, manteiga, trigo, sal, casca
Queijo ; Minas ; leite, amarelo, derreter, rato, fatia
Requeijão ; Copo ; cremoso, pão, leite, queijo, passar
Iogurte ; Manhã ; leite, morango, colher, fruta, fermentado
Manteiga ; Chapa ; pão, leite, derreter, amarela, margarina
Milho ; Cinema ; espiga, amarelo, pipoca, verde, festa
Mandioca ; Raiz ; aipim, macaxeira, frita, farinha, tapioca
Cenoura ; Bronzeado ; laranja, coelho, legume, raiz, bolo
Beterraba ; Mancha ; roxa, vermelha, salada, raiz, legume
Abóbora ; Outubro ; laranja, moranga, doce, sopa, semente
Alface ; Horta ; verde, folha, salada, tomate, verdura
Tomate ; Feira ; vermelho, molho, salada, fruta, ketchup
Pepino ; Problema ; verde, salada, picles, fatia, legumes
Cebola ; Emoção ; chorar, alho, cortar, tempero, anéis
Alho ; Proteção ; vampiro, dente, tempero, cheiro, cebola
Limão ; Expressão ; azedo, verde, limonada, suco, caipirinha
Laranja ; Manhã ; suco, cítrica, gomo, fruta, casca
Maçã ; Escola ; vermelha, fruta, árvore, mordida, pecado
Pera ; Silhueta ; fruta, verde, maçã, doce, casca
Uva ; Celebração ; vinho, cacho, roxa, fruta, passa
Morango ; Romance ; vermelho, fruta, chocolate, creme, semente
Manga ; Verão ; fruta, camisa, caroço, amarela, fiapo
Mamão ; Digestão ; fruta, laranja, sementes, café, papaia
Abacate ; Vitamina ; verde, caroço, fruta, guacamole, gordura
Coco ; Férias ; água, praia, branco, coqueiro, ralado
Maracujá ; Descanso ; azedo, suco, amarelo, sementes, fruta
Goiaba ; Interior ; fruta, doce, rosa, queijo, semente
Melão ; Hotel ; fruta, amarelo, sementes, doce, melancia
Pudim ; Desenformar ; leite, calda, caramelo, sobremesa, furo
Quindim ; Brilho ; amarelo, ovo, coco, doce, gema
Beijinho ; Comemoração ; coco, doce, brigadeiro, festa, cravo
Churros ; Parque ; doce, leite, açúcar, canela, frito
Brownie ; Quadrado ; chocolate, bolo, sobremesa, massa, forno
Gelatina ; Movimento ; colorida, sobremesa, geladeira, pó, mole
Mousse ; Leveza ; maracujá, chocolate, creme, doce, sobremesa
Pavê ; Piada ; Natal, sobremesa, biscoito, creme, chocolate
Rapadura ; Energia ; cana, açúcar, doce, duro, Nordeste
Algodão-doce ; Nuvem ; rosa, açúcar, parque, palito, doce
Maçã do amor ; Barraca ; vermelha, fruta, palito, calda, açúcar
Canjica ; Junho ; milho, branco, leite, doce, canela

# Objetos
Guarda-chuva ; Esquecimento ; chuva, abrir, cabo, molhado, sombrinha
Óculos ; Ajuste ; lentes, ver, armação, rosto, olhos
Relógio ; Atraso ; horas, ponteiro, tempo, pulso, minuto
Celular ; Distração ; telefone, tela, ligar, bolso, bateria
Chave ; Cópia ; abrir, fechadura, chaveiro, porta, trancar
Tesoura ; Artesanato ; lâmina, papel, ponta, cortar, metal
Escova de dentes ; Rotina ; pasta, escovar, cerdas, banheiro, boca
Travesseiro ; Viagem ; dormir, fronha, macio, cama, cabeça
Espelho ; Ensaio ; vidro, imagem, banheiro, reflexo, olhar
Vela ; Pedido ; fogo, cera, apagar, aniversário, pavio
Lanterna ; Apagão ; luz, pilha, acender, escuro, bateria
Mochila ; Passeio ; costas, alças, bolsa, escola, zíper
Garrafa ; Retorno ; água, tampa, vidro, líquido, plástico
Panela ; Pressão ; fogão, cozinhar, tampa, cozinha, cabo
Geladeira ; Madrugada ; gelo, comida, freezer, frio, cozinha
Televisão ; Maratona ; controle, canal, tela, sala, filme
Bicicleta ; Equilíbrio ; rodas, andar, guidão, pedal, corrente
Cadeira ; Espera ; pernas, mesa, encosto, sentar, assento
Livro ; Férias ; ler, capa, biblioteca, páginas, história
Lápis ; Rascunho ; grafite, borracha, apontador, escrever, desenhar
Bola ; Recreio ; futebol, chutar, jogo, redonda, chute
Chapéu ; Cerimônia ; aba, sol, boné, cabeça, usar
Sapato ; Festa ; cadarço, calçar, sola, pé, couro
Martelo ; Leilão ; bater, ferramenta, madeira, prego, cabo
Guitarra ; Festival ; cordas, rock, tocar, banda, elétrica
Pente ; Bolso ; dentes, pentear, escova, cabelo, desembaraçar
Vassoura ; Quintal ; chão, varrer, bruxa, limpar, cabo
Ventilador ; Barulho ; vento, hélice, ar, calor, girar
Controle remoto ; Disputa ; televisão, botão, pilha, sofá, canal
Cofrinho ; Futuro ; porquinho, dinheiro, guardar, moedas, economizar
Caneta ; Contrato ; tinta, escrever, azul, papel, assinatura
Borracha ; Segunda chance ; apagar, lápis, escola, erro, branca
Régua ; Precisão ; medir, linha, centímetros, escola, reta
Caderno ; Memória ; folha, escola, espiral, escrever, matéria
Estojo ; Organização ; lápis, caneta, escola, guardar, zíper
Grampeador ; Escritório ; papel, prender, grampo, metal, folhas
Envelope ; Segredo ; carta, correio, selo, papel, fechar
Calendário ; Planejamento ; data, mês, ano, dia, parede
Agenda ; Compromisso ; horário, anotar, dia, caderno, data
Calculadora ; Divisão ; conta, número, matemática, somar, botão
Computador ; Trabalho ; tela, teclado, mouse, internet, máquina
Mouse ; Navegação ; clique, computador, rato, cursor, botão
Teclado ; Atalho ; letras, computador, digitar, teclas, espaço
Carregador ; Viagem ; bateria, celular, tomada, cabo, energia
Fone de ouvido ; Privacidade ; música, som, escutar, cabeça, áudio
Câmera ; Recordação ; foto, vídeo, lente, imagem, flash
Microfone ; Palco ; voz, cantar, som, falar, show
Caixa de som ; Festa ; música, volume, áudio, alto, bluetooth
Rádio ; Companhia ; música, estação, ouvir, antena, notícia
Pilha ; Reserva ; energia, bateria, controle, pequena, carga
Tomada ; Parede ; energia, plugue, fio, ligar, elétrica
Lâmpada ; Ideia ; luz, teto, acender, iluminar, energia
Abajur ; Leitura ; luz, quarto, mesa, lâmpada, noite
Sofá ; Domingo ; sala, sentar, televisão, almofada, deitar
Mesa ; Reunião ; cadeira, almoço, madeira, pernas, jantar
Cama ; Recuperação ; dormir, quarto, colchão, lençol, travesseiro
Cobertor ; Cinema ; frio, cama, dormir, manta, inverno
Cortina ; Privacidade ; janela, sol, pano, abrir, sala
Tapete ; Recepção ; chão, sala, pisar, porta, limpar
Quadro ; Exposição ; parede, arte, pintura, moldura, imagem
Vaso ; Decoração ; planta, flor, terra, cerâmica, jardim
Balde ; Reforma ; água, alça, limpeza, plástico, chão
Rodo ; Banheiro ; água, chão, puxar, limpeza, borracha
Esponja ; Espuma ; louça, lavar, pia, detergente, amarela
Sabonete ; Hotel ; banho, cheiro, espuma, pele, lavar
Toalha ; Viagem ; secar, banho, pano, praia, molhado
Secador ; Ruído ; cabelo, vento, quente, elétrico, salão
Barbeador ; Rotina ; pelo, rosto, lâmina, cortar, barba
Perfume ; Memória ; cheiro, frasco, aroma, pele, spray
Batom ; Marca ; boca, lábios, vermelho, maquiagem, cor
Anel ; Compromisso ; dedo, ouro, aliança, joia, casamento
Colar ; Presente ; pescoço, joia, corrente, pérola, pingente
Brinco ; Par ; orelha, joia, furo, pendurar, ouro
Carteira ; Identidade ; dinheiro, bolso, cartão, couro, documento
Bolsa ; Passeio ; carregar, alça, ombro, guardar, carteira
Mala ; Destino ; viagem, roupa, aeroporto, rodinhas, bagagem
Cinto ; Ajuste ; cintura, calça, fivela, couro, prender
Meia ; Par ; pé, sapato, tênis, roupa, frio
Luva ; Proteção ; mão, dedo, frio, boxe, par
Capacete ; Segurança ; cabeça, moto, proteção, bicicleta, queda
Chinelo ; Verão ; pé, praia, borracha, calçar, sandália
Bota ; Trilha ; pé, chuva, sapato, couro, cano
Garfo ; Etiqueta ; comer, faca, talher, dentes, prato
Faca ; Preparo ; cortar, lâmina, cozinha, garfo, afiada
Colher ; Sobremesa ; sopa, talher, comer, prato, sorvete
Prato ; Almoço ; comida, louça, mesa, redondo, servir
Copo ; Brinde ; água, beber, vidro, líquido, suco
Xícara ; Pausa ; café, chá, alça, pires, beber
Caneca ; Presente ; café, alça, bebida, chá, cerâmica
Peneira ; Seleção ; farinha, filtrar, furos, cozinha, passar
Liquidificador ; Barulho ; suco, bater, cozinha, copo, lâmina
Micro-ondas ; Pressa ; esquentar, comida, cozinha, forno, minutos
Fogão ; Almoço ; fogo, panela, gás, cozinha, boca
Frigideira ; Café da manhã ; ovo, fritar, óleo, panela, cabo
Abridor ; Festa ; garrafa, tampa, lata, tirar, metal
Saca-rolhas ; Jantar ; vinho, garrafa, abrir, espiral, tampa
Alicate ; Oficina ; apertar, fio, ferramenta, cortar, segurar
Chave de fenda ; Montagem ; parafuso, ferramenta, girar, apertar, ponta
Escada ; Alcance ; subir, degrau, altura, descer, parede
Cadeado ; Segredo ; chave, trancar, portão, senha, segurança

# Profissões
Médico ; Espera ; doente, remédio, consulta, hospital, jaleco
Professor ; Chamada ; aula, aluno, ensinar, escola, prova
Bombeiro ; Plantão ; fogo, incêndio, mangueira, sirene, resgate
Policial ; Ronda ; ladrão, prender, farda, viatura, crime
Cozinheiro ; Turno ; comida, restaurante, panela, avental, receita
Dentista ; Ansiedade ; dente, boca, cárie, sorriso, broca
Motorista ; Atalho ; dirigir, carro, ônibus, volante, trânsito
Pedreiro ; Nível ; tijolo, cimento, construir, obra, parede
Jardineiro ; Primavera ; flor, jardim, regar, plantas, poda
Padeiro ; Fermentação ; pão, forno, farinha, madrugada, massa
Piloto ; Escala ; avião, voar, corrida, cabine, aeroporto
Astronauta ; Isolamento ; foguete, Lua, planeta, espaço, capacete
Veterinário ; Vacina ; animal, cachorro, médico, bichos, clínica
Cabeleireiro ; Agenda ; cabelo, cortar, salão, tesoura, pente
Carteiro ; Portão ; correio, entregar, envelope, cartas, entrega
Garçom ; Gorjeta ; restaurante, mesa, servir, bandeja, pedido
Advogado ; Prazo ; lei, juiz, defender, tribunal, processo
Fotógrafo ; Registro ; foto, retrato, flash, câmera, lente
Palhaço ; Infância ; rir, nariz, engraçado, circo, maquiagem
Mecânico ; Ruído ; carro, consertar, motor, oficina, peça
Pescador ; Paciência ; peixe, rede, mar, barco, isca
Costureira ; Ajuste ; roupa, linha, costurar, agulha, tecido
Juiz de futebol ; Pressão ; cartão, falta, jogo, apito, campo
Eletricista ; Segurança ; luz, choque, tomada, fios, energia
Salva-vidas ; Vigilância ; afogar, mar, piscina, praia, resgate
Enfermeiro ; Turno ; hospital, médico, paciente, cuidar, injeção
Psicólogo ; Escuta ; terapia, mente, consulta, conversa, emoções
Fisioterapeuta ; Retorno ; exercício, reabilitação, movimento, lesão, músculo
Nutricionista ; Equilíbrio ; dieta, comida, alimentação, peso, saúde
Farmacêutico ; Plantão ; remédio, receita, farmácia, medicamento, balcão
Cirurgião ; Precisão ; operar, hospital, médico, bisturi, cirurgia
Pediatra ; Crescimento ; criança, médico, bebê, consulta, vacina
Oftalmologista ; Leitura ; olhos, visão, óculos, médico, enxergar
Cardiologista ; Ritmo ; coração, médico, pressão, sangue, consulta
Fonoaudiólogo ; Comunicação ; fala, voz, som, audição, pronúncia
Massagista ; Alívio ; mãos, costas, relaxar, dor, corpo
Personal trainer ; Disciplina ; academia, treino, exercício, músculo, aluno
Atleta ; Meta ; esporte, competição, medalha, treino, corrida
Jogador de futebol ; Contrato ; gol, bola, campo, time, chuteira
Treinador ; Estratégia ; time, técnico, atleta, esporte, treino
Nadador ; Tempo ; piscina, água, competição, nado, mergulho
Bailarina ; Postura ; dança, palco, balé, sapatilha, ponta
Cantor ; Turnê ; música, voz, palco, microfone, cantar
Ator ; Ensaio ; personagem, novela, filme, teatro, cena
Diretor de cinema ; Visão ; filme, câmera, ação, cena, ator
Músico ; Harmonia ; instrumento, banda, som, tocar, show
Baterista ; Coordenação ; banda, baqueta, tambor, ritmo, música
Pianista ; Recital ; teclas, piano, música, tocar, instrumento
DJ ; Madrugada ; festa, música, pista, tocar, som
Mágico ; Segredo ; truque, cartola, coelho, ilusão, palco
Humorista ; Observação ; piada, rir, comédia, palco, engraçado
Modelo ; Vitrine ; moda, roupa, passarela, desfile, foto
Estilista ; Temporada ; roupa, moda, desenho, coleção, costura
Maquiador ; Bastidores ; rosto, batom, pincel, beleza, pele
Manicure ; Detalhe ; unha, esmalte, mão, salão, pintar
Barbeiro ; Tradição ; barba, cabelo, cortar, lâmina, homem
Tatuador ; Permanência ; pele, desenho, tinta, agulha, corpo
Pintor ; Acabamento ; tinta, parede, pincel, cor, rolo
Escultor ; Volume ; estátua, pedra, arte, argila, forma
Escritor ; Imaginação ; livro, autor, história, escrever, texto
Jornalista ; Apuração ; notícia, reportagem, jornal, entrevista, televisão
Apresentador ; Improviso ; programa, televisão, palco, público, microfone
Locutor ; Trânsito ; rádio, voz, anúncio, falar, microfone
Tradutor ; Contexto ; idioma, língua, inglês, texto, palavra
Bibliotecário ; Silêncio ; livro, biblioteca, leitura, empréstimo, organizar
Diretor de escola ; Reunião ; aluno, professor, ensino, regra, sala
Programador ; Lógica ; código, computador, software, aplicativo, sistema
Designer ; Identidade ; desenho, imagem, gráfico, arte, criação
Engenheiro ; Cálculo ; obra, projeto, construção, ponte, estrutura
Arquiteto ; Espaço ; planta, casa, projeto, construção, desenho
Encanador ; Vazamento ; água, cano, torneira, pia, consertar
Marceneiro ; Encomenda ; madeira, móvel, serra, mesa, armário
Serralheiro ; Faísca ; metal, ferro, portão, solda, grade
Vidraceiro ; Transparência ; vidro, janela, cortar, espelho, porta
Chaveiro ; Emergência ; chave, porta, fechadura, cópia, abrir
Zelador ; Manutenção ; prédio, limpeza, cuidar, condomínio, serviço
Porteiro ; Turno ; entrada, prédio, portão, morador, segurança
Segurança ; Evento ; proteger, guarda, vigiar, uniforme, risco
Detetive ; Pista ; crime, investigar, mistério, polícia, suspeito
Juiz ; Decisão ; tribunal, sentença, lei, advogado, julgamento
Contador ; Balanço ; imposto, dinheiro, empresa, contas, números
Secretário ; Agenda ; telefone, reunião, escritório, horário, chefe
Recepcionista ; Chegada ; hotel, entrada, balcão, atender, cliente
Vendedor ; Meta ; loja, cliente, produto, comprar, preço
Caixa de supermercado ; Fila ; troco, compra, dinheiro, código, mercado
Entregador ; Endereço ; moto, pedido, comida, pacote, entrega
Taxista ; Bandeira ; carro, passageiro, corrida, táxi, motorista
Caminhoneiro ; Distância ; estrada, carga, caminhão, dirigir, viagem
Maquinista ; Percurso ; trem, trilho, estação, conduzir, vagão
Comissário de bordo ; Instruções ; avião, voo, passageiro, viagem, piloto
Marinheiro ; Horizonte ; navio, mar, barco, uniforme, tripulação
Capitão de navio ; Comando ; mar, barco, tripulação, leme, porto
Agricultor ; Estação ; plantar, colheita, terra, campo, fazenda
Fazendeiro ; Propriedade ; gado, campo, vaca, terra, rural
Apicultor ; Doçura ; mel, abelha, colmeia, picada, enxame
Açougueiro ; Corte ; carne, faca, boi, bife, açougue
Confeiteiro ; Celebração ; bolo, doce, açúcar, forno, festa
Pizzaiolo ; Rodízio ; pizza, massa, forno, queijo, redonda
Barman ; Noite ; bebida, coquetel, bar, gelo, copo
Diarista ; Rotina ; limpeza, casa, faxina, limpar, trabalho

# Ações para mímica
Escovar os dentes ; Viagem ; boca, pasta, escova, manhã, espuma
Dirigir ; Atenção ; volante, motorista, rua, carro, marcha
Nadar ; Competição ; piscina, mar, braçada, água, mergulho
Dançar ; Casamento ; ritmo, festa, corpo, música, passos
Pescar ; Silêncio ; peixe, anzol, isca, vara, linha
Cozinhar ; Improviso ; comida, fogão, receita, panela, tempero
Tirar foto ; Lembrança ; celular, imagem, sorrir, câmera, flash
Andar de bicicleta ; Passeio ; pedalar, roda, capacete, pedal, guidão
Jogar boliche ; Precisão ; bola, pista, strike, pinos, derrubar
Pular corda ; Recreio ; saltar, criança, bater, brincadeira, ritmo
Tocar violão ; Roda ; música, instrumento, dedo, cordas, acorde
Lavar louça ; Rotina ; prato, sabão, esponja, pia, talher
Passar roupa ; Vapor ; quente, camisa, amassado, ferro, tábua
Dormir ; Intervalo ; sono, sonhar, noite, cama, ronco
Espirrar ; Poeira ; nariz, atchim, saúde, gripe, alergia
Tomar banho ; Pressa ; água, sabonete, toalha, chuveiro, lavar
Chutar a bola ; Disputa ; pé, futebol, jogador, gol, perna
Pintar parede ; Reforma ; tinta, cor, casa, rolo, pincel
Plantar ; Espera ; semente, muda, regar, terra, crescer
Remar ; Equipe ; barco, remo, rio, canoa, água
Surfar ; Equilíbrio ; prancha, mar, praia, onda, esporte
Malhar ; Rotina ; peso, músculo, exercício, academia, treino
Ler jornal ; Domingo ; papel, revista, letra, notícia, manchete
Trocar pneu ; Imprevisto ; carro, furado, macaco, estrada, roda
Fazer bolo ; Comemoração ; massa, farinha, aniversário, forno, açúcar
Abrir guarda-chuva ; Previsão ; molhar, sombrinha, vento, chuva, cabo
Andar a cavalo ; Passeio ; galopar, montar, sela, rédea, animal
Andar de patins ; Parque ; deslizar, cair, pista, rodinhas, equilíbrio
Andar de skate ; Praça ; manobra, prancha, roda, rampa, pista
Andar na corda bamba ; Concentração ; circo, altura, cair, equilíbrio, fio
Aplaudir ; Reconhecimento ; palma, bater, show, plateia, mãos
Arrumar a cama ; Rotina ; dormir, quarto, cobertor, lençol, travesseiro
Assistir a um filme de terror ; Companhia ; medo, cinema, grito, susto, escuro
Assoprar velas ; Pedido ; bolo, apagar, parabéns, aniversário, festa
Atender o telefone ; Interrupção ; celular, ligar, falar, alô, ouvido
Boxear ; Defesa ; soco, luta, ringue, luva, golpe
Bocejar ; Reunião ; boca, cansado, abrir, sono, preguiça
Brincar de cabo de guerra ; Equipe ; corda, puxar, força, times, ganhar
Brincar de estátua ; Pausa ; congelar, música, mexer, parado, imóvel
Caçar uma mosca ; Irritação ; inseto, matar, voar, zumbido, bater
Calçar meias ; Inverno ; sapato, vestir, frio, pé, par
Carregar uma caixa pesada ; Entrega ; peso, força, costas, mudança, levantar
Chorar ; Despedida ; lágrima, olho, lenço, tristeza, soluço
Colocar lente de contato ; Cuidado ; óculos, enxergar, dedo, olho, visão
Comer macarrão ; Almoço ; massa, molho, enrolar, garfo, espaguete
Comer pimenta ; Desafio ; boca, água, picante, ardido, queimar
Cortar cebola ; Preparo ; chorar, faca, cozinha, lágrima, picar
Cortar o cabelo ; Mudança ; salão, barbeiro, pente, tesoura, aparar
Costurar ; Reparo ; agulha, roupa, botão, linha, tecido
Desarmar uma bomba ; Contagem ; explodir, tempo, cortar, fio, explosão
Dar banho no cachorro ; Bagunça ; água, molhado, animal, shampoo, espuma
Descascar banana ; Lanche ; casca, macaco, comer, fruta, amarela
Empurrar um carro ; Pane ; força, motor, rua, enguiçado, rodas
Encher um balão ; Decoração ; soprar, festa, estourar, fôlego, ar
Escalar uma montanha ; Superação ; subir, pedra, altura, corda, pico
Esquiar ; Férias ; gelo, frio, descer, neve, deslizar
Fazer a barba ; Rotina ; rosto, lâmina, espuma, espelho, cortar
Fazer flexão ; Disciplina ; braço, exercício, academia, chão, peito
Fazer ioga ; Pausa ; respirar, alongar, posição, calma, tapete
Fazer mágica ; Surpresa ; coelho, truque, varinha, cartola, ilusão
Fazer uma selfie ; Viagem ; foto, celular, câmera, sorriso, rosto
Fugir de abelhas ; Pânico ; correr, picada, mel, enxame, ferroada
Jogar basquete ; Altura ; bola, quadra, arremesso, cesta, pular
Jogar tênis ; Dupla ; bola, quadra, rede, raquete, saque
Jogar videogame ; Competição ; console, botão, tela, controle, jogo
Lutar com espada ; Honra ; pirata, cavaleiro, esgrima, duelo, lâmina
Maquiar-se ; Espetáculo ; rosto, espelho, sombra, batom, pincel
Martelar um prego ; Reforma ; martelo, dedo, madeira, parede, ferramenta
Mergulhar ; Férias ; mar, água, nadar, fundo, piscina
Pedir carona ; Economia ; estrada, carro, viagem, polegar, braço
Pegar um ônibus lotado ; Atraso ; transporte, passageiro, ponto, aperto, viagem
Pentear o cabelo ; Preparação ; pente, cabeça, espelho, escova, fios
Procurar as chaves ; Atraso ; porta, perder, achar, bolso, fechadura
Regar as plantas ; Rotina ; água, flor, jardim, regador, terra
Soltar pipa ; Férias ; linha, céu, papagaio, vento, voar
Subir uma escada ; Esforço ; andar, descer, altura, degrau, prédio
Tirar leite da vaca ; Manhã ; ordenhar, fazenda, teta, balde, leiteira
Tocar bateria ; Ensaio ; música, tambor, barulho, baqueta, ritmo
Tocar piano ; Recital ; música, dedo, instrumento, teclas, som
Trocar uma fralda ; Madrugada ; cocô, limpar, talco, bebê, xixi
Varrer a casa ; Visita ; chão, pó, limpar, vassoura, poeira
Abrir um pote ; Resistência ; tampa, girar, força, vidro, conserva
Amarrar o tênis ; Preparação ; cadarço, sapato, laço, pé, nó
Andar de moto ; Trânsito ; capacete, acelerar, guidão, pilotar, duas
Bater palmas no ritmo ; Compasso ; mãos, música, aplauso, som, acompanhar
Beber com canudo ; Intervalo ; copo, suco, boca, puxar, líquido
Cantar no chuveiro ; Acústica ; banho, música, voz, água, banheiro
Carregar um bebê ; Cuidado ; colo, criança, braço, pequeno, ninar
Colar um cartaz ; Divulgação ; parede, papel, anúncio, grudar, fita
Comer pipoca no cinema ; Sessão ; filme, milho, balde, boca, tela
Dar um nó ; Habilidade ; corda, amarrar, laço, prender, ponta
Desenhar um coração ; Bilhete ; lápis, amor, papel, traçar, paixão
Dobrar uma camiseta ; Organização ; roupa, armário, manga, guardar, pano
Fazer malabarismo ; Coordenação ; bolas, circo, jogar, ar, pegar
Inflar um pneu ; Preparo ; bomba, ar, roda, encher, bicicleta
Lavar o carro ; Domingo ; água, espuma, mangueira, veículo, esponja
Montar uma barraca ; Aventura ; acampamento, lona, dormir, camping, armar
Patinar no gelo ; Inverno ; frio, deslizar, pista, patins, neve
Tocar flauta ; Ensaio ; soprar, música, instrumento, boca, dedos
Vestir um casaco ; Previsão ; frio, manga, roupa, braço, inverno

# Lugares
Padaria ; Madrugada ; pão, café, padeiro, manhã, farinha
Pastelaria ; Intervalo ; pastel, queijo, fritura, massa, óleo
Churrascaria ; Encontro ; carne, espeto, garçom, rodízio, churrasco
Sorveteria ; Passeio ; sorvete, casquinha, gelado, verão, sabores
Feira livre ; Sacola ; fruta, verdura, rua, barracas, pastel
Festa junina ; Inverno ; quadrilha, milho, caipira, fogueira, dança
Desfile de escola de samba ; Competição ; Carnaval, avenida, fantasia, bateria, carro
Casamento ; Promessa ; noiva, igreja, aliança, festa, noivo
Aniversário infantil ; Convite ; parabéns, vela, bolo, criança, festa
Campinho de futebol ; Bairro ; gol, jogar, grama, bola, time
Estádio em dia de clássico ; Rivalidade ; futebol, time, torcida, gol, arquibancada
Quiosque na praia ; Descanso ; mar, coco, sol, areia, bebida
Cachoeira ; Trilha ; queda, rio, pedra, água, natureza
Fazenda ; Amanhecer ; vaca, campo, sítio, animais, gado
Acampamento ; Férias ; fogueira, mato, dormir, barraca, camping
Zoológico ; Passeio ; animal, leão, bicho, jaulas, grade
Aquário ; Imersão ; tubarão, água, vidro, peixes, tanque
Parque de diversões ; Fila ; montanha-russa, criança, brinquedos, roda-gigante, ingresso
Cinema ; Encontro ; filme, pipoca, ingresso, tela, sala
Museu ; Excursão ; quadro, antigo, exposição, arte, história
Biblioteca ; Pesquisa ; livro, ler, estante, silêncio, estudar
Shopping ; Chuva ; compras, vitrine, lojas, cinema, praça
Rodoviária ; Despedida ; ônibus, passagem, mala, viagem, embarque
Metrô na hora do rush ; Atraso ; trem, estação, lotado, vagão, gente
Academia ; Disciplina ; peso, músculo, malhar, suor, treino
Salão de beleza ; Agenda ; unha, cortar, cabelo, pente, espelho
Farmácia ; Plantão ; doente, receita, comprar, remédio, medicamento
Consultório do dentista ; Ansiedade ; dente, boca, cadeira, broca, sorriso
Pet shop ; Passeio ; cachorro, ração, animal, banho, gato
Corpo de bombeiros ; Plantão ; fogo, incêndio, sirene, caminhão, resgate
Aeroporto ; Conexão ; avião, voo, viagem, mala, embarque
Hospital ; Plantão ; médico, enfermeiro, paciente, doente, emergência
Escola ; Chamada ; aluno, professor, aula, prova, estudar
Universidade ; Diploma ; faculdade, curso, aluno, campus, professor
Creche ; Adaptação ; bebê, criança, escola, cuidar, brincar
Igreja ; Domingo ; missa, padre, rezar, culto, altar
Cemitério ; Memória ; morto, túmulo, enterro, flores, caixão
Praça ; Encontro ; banco, árvore, parque, cidade, centro
Parquinho ; Recreio ; criança, balanço, escorregador, brincar, areia
Praia ; Férias ; mar, areia, sol, onda, guarda-sol
Ilha ; Isolamento ; água, mar, cercada, terra, barco
Deserto ; Resistência ; areia, quente, camelo, oásis, seco
Floresta ; Sombra ; árvore, mata, verde, natureza, animal
Caverna ; Eco ; escuro, pedra, morcego, gruta, buraco
Montanha ; Desafio ; subir, altura, pico, escalar, neve
Vulcão ; Pressão ; lava, fogo, erupção, montanha, quente
Lago ; Reflexo ; água, peixe, rio, nadar, barco
Piscina ; Calor ; nadar, água, cloro, mergulho, clube
Clube ; Fim de semana ; piscina, sócio, esporte, lazer, quadra
Quadra de basquete ; Altura ; bola, cesta, esporte, arremesso, jogo
Pista de corrida ; Ritmo ; velocidade, atleta, carro, correr, volta
Autódromo ; Ruído ; carro, corrida, piloto, pista, velocidade
Circo ; Equilíbrio ; palhaço, lona, espetáculo, mágico, malabarista
Teatro ; Ensaio ; palco, ator, peça, plateia, cortina
Casa de shows ; Energia ; música, palco, cantor, público, ingresso
Balada ; Madrugada ; dança, música, festa, noite, DJ
Bar ; Conversa ; cerveja, bebida, mesa, balcão, amigos
Restaurante ; Reserva ; comida, garçom, mesa, cardápio, almoço
Pizzaria ; Reunião ; massa, queijo, forno, pizza, fatia
Lanchonete ; Intervalo ; lanche, hambúrguer, balcão, comer, sanduíche
Cafeteria ; Pausa ; café, xícara, bebida, bolo, leite
Supermercado ; Lista ; compras, carrinho, caixa, comida, prateleira
Açougue ; Fila ; carne, bife, boi, faca, quilo
Peixaria ; Gelo ; peixe, mar, camarão, vender, cheiro
Floricultura ; Presente ; flor, buquê, rosa, planta, jardim
Livraria ; Lançamento ; livro, comprar, ler, autor, prateleira
Papelaria ; Fevereiro ; caderno, lápis, escola, caneta, material
Loja de roupas ; Tamanho ; provar, camisa, comprar, calça, vitrine
Banco ; Senha ; dinheiro, conta, saque, fila, cartão
Correios ; Rastreamento ; carta, encomenda, selo, pacote, enviar
Delegacia ; Relato ; polícia, crime, preso, ocorrência, denúncia
Tribunal ; Decisão ; juiz, advogado, julgamento, lei, justiça
Prisão ; Rotina ; preso, cela, cadeia, crime, grade
Prefeitura ; Gestão ; prefeito, cidade, governo, município, política
Hotel ; Reserva ; quarto, dormir, viagem, recepção, hospedagem
Pousada ; Sossego ; hotel, viagem, quarto, dormir, hospedagem
Porto ; Comércio ; navio, mar, carga, barco, cais
Estação de trem ; Partida ; trilho, vagão, viagem, plataforma, passagem
Ponto de ônibus ; Espera ; transporte, passageiro, rua, linha, parada
Posto de gasolina ; Viagem ; combustível, carro, abastecer, frentista, litro
Oficina mecânica ; Diagnóstico ; carro, motor, conserto, mecânico, ferramenta
Lava-rápido ; Brilho ; carro, água, lavar, espuma, limpeza
Estacionamento ; Vaga ; carro, parar, garagem, ticket, veículo
Garagem ; Arrumação ; carro, casa, guardar, portão, veículo
Cozinha ; Improviso ; comida, fogão, panela, cozinhar, geladeira
Banheiro ; Intervalo ; chuveiro, privada, pia, banho, vaso
Quarto ; Refúgio ; cama, dormir, armário, casa, travesseiro
Sala de estar ; Visita ; sofá, televisão, casa, sentar, sofá-cama
Varanda ; Brisa ; casa, sacada, apartamento, vista, rede
Quintal ; Domingo ; casa, jardim, fundo, cachorro, churrasco
Elevador ; Silêncio ; andar, subir, descer, botão, prédio
Escritório ; Prazo ; trabalho, mesa, computador, chefe, reunião
Fábrica ; Turno ; máquina, indústria, produção, produto, trabalhador
Laboratório ; Descoberta ; ciência, experiência, pesquisa, teste, química
Estúdio de gravação ; Repetição ; música, microfone, som, cantor, gravar
Ateliê ; Inspiração ; artista, pintura, arte, pincel, trabalho
Horta ; Paciência ; planta, verdura, terra, legume, alface
Jardim botânico ; Passeio ; planta, árvore, flor, natureza, parque
Parque aquático ; Adrenalina ; piscina, água, toboágua, diversão, nadar
Mirante ; Fotografia ; vista, alto, paisagem, observar, cidade

# Personagens
Batman ; Herança ; Robin, Coringa, Gotham, morcego, máscara
Homem-Aranha ; Responsabilidade ; Peter, prédio, teia, picada, herói
Superman ; Redação ; criptonita, voar, capa, Clark, força
Mulher-Maravilha ; Ilha ; amazona, tiara, laço, escudo, Diana
Hulk ; Controle ; forte, raiva, esmagar, verde, gigante
Harry Potter ; Plataforma ; Hogwarts, varinha, bruxo, magia, óculos
Shrek ; Isolamento ; ogro, burro, Fiona, pântano, verde
Mickey Mouse ; Parque ; rato, Disney, Minnie, orelhas, preto
Bob Esponja ; Expediente ; Patrick, amarelo, oceano, hambúrguer, abacaxi
Pikachu ; Amizade ; Pokémon, amarelo, Ash, choque, raio
Mario ; Resgate ; Luigi, bigode, cogumelo, encanador, princesa
Sonic ; Pressa ; azul, ouriço, correr, velocidade, anéis
Branca de Neve ; Refúgio ; anões, bruxa, espelho, maçã, princesa
Cinderela ; Transformação ; baile, meia-noite, sapatinho, fada, princesa
Chapeuzinho Vermelho ; Caminho ; vovó, cesta, lobo, floresta, menina
Pinóquio ; Consciência ; mentira, madeira, nariz, boneco, grilo
Peter Pan ; Infância ; Sininho, Gancho, voar, pirata, menino
Saci ; Travessura ; perna, cachimbo, redemoinho, gorro, vermelho
Curupira ; Proteção ; floresta, folclore, trás, pés, cabelo
Mônica ; Força ; dentuça, Sansão, Cebolinha, coelho, vermelho
Cebolinha ; Estratégia ; Mônica, cabelo, plano, troca, coelho
Chaves ; Pátio ; vila, Quico, barril, sanduíche, México
Chapolin ; Coragem ; herói, anteninhas, marreta, vermelho, martelo
Pica-Pau ; Confusão ; pássaro, risada, madeira, bico, árvore
Scooby-Doo ; Investigação ; cachorro, Salsicha, fantasma, mistério, desenho
Homer Simpson ; Expediente ; Bart, cerveja, rosquinha, amarelo, família
Darth Vader ; Família ; Jedi, Luke, capacete, respiração, sabre
Elsa ; Isolamento ; Frozen, Anna, rainha, gelo, neve
Buzz Lightyear ; Missão ; Woody, brinquedo, espaço, infinito, astronauta
Papai Noel ; Correspondência ; Natal, barba, rena, presentes, dezembro
Sherlock Holmes ; Dedução ; detetive, Watson, lupa, crime, Londres
Drácula ; Convite ; vampiro, morcego, caixão, sangue, castelo
Coringa ; Caos ; Batman, palhaço, sorriso, vilão, maquiagem
Robin ; Aprendiz ; Batman, parceiro, herói, capa, máscara
Mulher-Gato ; Telhado ; Batman, gata, ladra, preto, felina
Flash ; Atraso ; velocidade, correr, rápido, raio, vermelho
Aquaman ; Diplomacia ; mar, peixe, tridente, água, herói
Homem de Ferro ; Inventor ; armadura, Tony, Stark, Marvel, herói
Capitão América ; Passado ; escudo, herói, Marvel, soldado, Steve
Thor ; Dignidade ; martelo, trovão, deus, Marvel, Loki
Pantera Negra ; Herança ; Wakanda, rei, Marvel, herói, traje
Viúva Negra ; Espionagem ; Marvel, Natasha, Vingadores, ruiva, heroína
Wolverine ; Regeneração ; garras, Logan, mutante, X-Men, metal
Deadpool ; Ironia ; máscara, vermelho, Marvel, piada, herói
Thanos ; Coleção ; luva, estalo, joias, roxo, Vingadores
Loki ; Adoção ; Thor, deus, irmão, mentira, Marvel
Hermione Granger ; Biblioteca ; Harry, bruxa, Hogwarts, magia, amiga
Voldemort ; Tabu ; Harry, vilão, nariz, bruxo, magia
Gandalf ; Passagem ; mago, anel, barba, cajado, Frodo
Frodo ; Fardo ; anel, hobbit, Sam, jornada, Senhor
Yoda ; Sintaxe ; verde, Jedi, mestre, força, pequeno
Luke Skywalker ; Treinamento ; Jedi, pai, Vader, sabre, força
Princesa Leia ; Resistência ; Luke, irmã, guerra, rebelde, cabelo
Indiana Jones ; Museu ; chicote, chapéu, arqueólogo, aventura, tesouro
Jack Sparrow ; Dívida ; pirata, navio, Caribe, capitão, rum
James Bond ; Elegância ; espião, agente, 007, missão, secreto
Rocky Balboa ; Escada ; boxe, luta, Stallone, ringue, campeão
Wandinha ; Baile ; Addams, preto, trança, família, mão
Barbie ; Carreira ; boneca, rosa, Ken, loira, brinquedo
Ken ; Praia ; Barbie, boneco, namorado, rosa, loiro
Tarzan ; Adaptação ; selva, macaco, cipó, Jane, floresta
Aladdin ; Desejo ; lâmpada, gênio, tapete, Jasmine, ladrão
Ariel ; Troca ; sereia, mar, voz, ruiva, Disney
Rapunzel ; Liberdade ; cabelo, torre, princesa, longo, trança
Bela ; Leitura ; Fera, princesa, rosa, castelo, Disney
Mulan ; Honra ; China, guerra, soldado, Disney, dragão
Moana ; Navegação ; mar, ilha, Maui, oceano, Disney
Simba ; Retorno ; leão, rei, Mufasa, savana, filhote
Olaf ; Verão ; neve, boneco, Frozen, Elsa, cenoura
Woody ; Lealdade ; caubói, brinquedo, Buzz, chapéu, xerife
Nemo ; Escola ; peixe, laranja, mar, procurar, palhaço
Dory ; Lembrança ; peixe, azul, memória, Nemo, esquecer
Stitch ; Família ; alienígena, azul, Lilo, Havaí, orelhas
Fiona ; Aceitação ; Shrek, princesa, ogra, verde, castelo
Gato de Botas ; Olhar ; espada, Shrek, chapéu, felino, ogro
Po ; Apetite ; panda, kung-fu, luta, gordura, dragão
Velma ; Análise ; óculos, Scooby, mistério, laranja, detetive
Pato Donald ; Irritação ; Disney, marinheiro, bico, Mickey, ave
Pateta ; Desastre ; Disney, Mickey, amigo, cachorro, atrapalhado
Minnie ; Laço ; Mickey, Disney, rato, vestido, namorada
Pernalonga ; Deboche ; coelho, cenoura, desenho, orelha, velhinho
Patolino ; Rivalidade ; pato, preto, desenho, bico, Pernalonga
Piu-Piu ; Inocência ; amarelo, pássaro, gato, Frajola, gaiola
Tom ; Perseguição ; gato, Jerry, rato, desenho, cinza
Jerry ; Armadilha ; rato, Tom, queijo, gato, desenho
Garfield ; Calendário ; gato, lasanha, laranja, preguiça, sono
Snoopy ; Imaginação ; cachorro, Charlie, branco, casinha, Brown
Patrick ; Vizinhança ; estrela, rosa, Bob, Esponja, pedra
Lula Molusco ; Arte ; clarinete, Bob, vizinho, tentáculos, rabugento
Bart Simpson ; Castigo ; Homer, amarelo, skate, filho, Simpsons
Lisa Simpson ; Consciência ; saxofone, Bart, amarela, inteligente, Simpsons
Goku ; Superação ; esfera, dragão, luta, anime, saiyajin
Naruto ; Rejeição ; ninja, anime, laranja, raposa, aldeia
Ash Ketchum ; Jornada ; Pikachu, Pokémon, treinador, boné, capturar
Luigi ; Companhia ; Mario, verde, irmão, encanador, Nintendo
Cascão ; Economia ; banho, água, sujeira, Mônica, Cebolinha
Magali ; Apetite ; melancia, comer, Mônica, amarelo, fome
Chico Bento ; Interior ; roça, caipira, Mônica, fazenda, chapéu
Seu Madruga ; Dívida ; Chaves, aluguel, vila, Chiquinha, bigode
Dona Florinda ; Status ; Quico, Chaves, vila, professor, mãe

# Filmes e séries
Titanic ; Retrato ; navio, iceberg, Jack, Rose, afundar
Avatar ; Conexão ; azul, Pandora, alienígena, planeta, natureza
Matrix ; Escolha ; Neo, pílula, realidade, máquina, simulação
Jurassic Park ; Extinção ; dinossauro, ilha, parque, fóssil, cientista
De Volta para o Futuro ; Encontro ; tempo, carro, viagem, passado, Marty
E.T. – O Extraterrestre ; Saudade ; alienígena, bicicleta, dedo, casa, telefone
King Kong ; Escalada ; gorila, gigante, prédio, ilha, macaco
O Rei Leão ; Responsabilidade ; Simba, Mufasa, África, Scar, reino
Frozen ; Distância ; Elsa, Anna, gelo, neve, princesa
Toy Story ; Mudança ; brinquedo, Woody, Buzz, Andy, boneco
Procurando Nemo ; Proteção ; peixe, pai, oceano, Dory, filho
Divertida Mente ; Mudança ; emoções, alegria, tristeza, cabeça, memória
Monstros S.A. ; Energia ; porta, susto, criança, grito, monstro
Carros ; Desvio ; corrida, McQueen, carro, pista, velocidade
Ratatouille ; Crítica ; rato, cozinha, Paris, comida, chef
Os Incríveis ; Rotina ; família, herói, poderes, vermelho, Pixar
Up – Altas Aventuras ; Promessa ; balões, casa, velho, voar, menino
Viva – A Vida é uma Festa ; Memória ; México, mortos, música, família, violão
Encanto ; Expectativa ; família, casa, magia, Bruno, Mirabel
Madagascar ; Fuga ; zoológico, leão, zebra, ilha, animais
A Era do Gelo ; Migração ; mamute, preguiça, esquilo, frio, neve
Meu Malvado Favorito ; Adoção ; Gru, Minions, vilão, amarelo, lua
Minions ; Lealdade ; amarelo, banana, Gru, óculos, vilão
A Fuga das Galinhas ; Plano ; galinha, granja, escapar, torta, voar
Como Treinar o Seu Dragão ; Confiança ; viking, ilha, Banguela, voar, Soluço
A Bela e a Fera ; Prazo ; rosa, castelo, princesa, monstro, amor
A Pequena Sereia ; Contrato ; Ariel, mar, voz, príncipe, peixe
Enrolados ; Festival ; cabelo, Rapunzel, torre, lanterna, princesa
O Show de Truman ; Rotina ; televisão, realidade, vida, câmera, programa
Forrest Gump ; Coincidência ; corrida, chocolate, banco, história, Tom
O Máskara ; Desinibição ; verde, rosto, Jim, Carrey, máscara
Esqueceram de Mim ; Viagem ; Natal, casa, sozinho, ladrões, Kevin
Matilda ; Biblioteca ; escola, menina, poderes, diretora, professora
A Fantástica Fábrica de Chocolate ; Convite ; Wonka, bilhete, doce, Charlie, bala
Jumanji ; Consequências ; jogo, floresta, tabuleiro, aventura, selva
Karate Kid ; Disciplina ; luta, mestre, aluno, karatê, treino
Top Gun ; Rivalidade ; avião, piloto, caça, Tom, Cruise
Velozes e Furiosos ; Família ; carro, corrida, velocidade, Diesel, ação
Missão Impossível ; Disfarce ; espião, Tom, Cruise, ação, agente
Piratas do Caribe ; Maldição ; Jack, navio, mar, pirata, Sparrow
Star Wars ; Linhagem ; Jedi, força, galáxia, Vader, sabre
O Senhor dos Anéis ; Tentação ; Frodo, anel, hobbit, Gandalf, jornada
O Hobbit ; Visita ; Bilbo, dragão, anel, aventura, Gandalf
Harry Potter e a Pedra Filosofal ; Convite ; bruxo, magia, Hogwarts, varinha, escola
As Crônicas de Nárnia ; Inverno ; armário, leão, irmãos, magia, mundo
Jogos Vorazes ; Sobrevivência ; arena, arco, Katniss, competição, distrito
Crepúsculo ; Escolha ; vampiro, lobo, Bella, Edward, romance
Os Vingadores ; Aliança ; Marvel, heróis, Hulk, Thor, equipe
Pantera Negra: Wakanda para Sempre ; Luto ; Marvel, reino, herói, África, Shuri
Batman: O Cavaleiro das Trevas ; Escolha ; Coringa, Gotham, morcego, herói, vilão
A Origem ; Arquitetura ; sonho, pião, dormir, mente, Leonardo
Interestelar ; Distância ; espaço, tempo, planeta, buraco, gravidade
Gravidade ; Isolamento ; astronauta, espaço, Terra, satélite, órbita
Perdido em Marte ; Cultivo ; batata, astronauta, planeta, espaço, vermelho
O Sexto Sentido ; Segredo ; morto, criança, fantasma, medo, espírito
O Iluminado ; Inverno ; hotel, machado, terror, gêmeas, neve
Pânico ; Telefonema ; máscara, assassino, terror, faca, grito
Invocação do Mal ; Investigação ; terror, casa, fantasma, demônio, casal
It – A Coisa ; Infância ; palhaço, balão, terror, esgoto, medo
Um Lugar Silencioso ; Cuidado ; som, silêncio, monstro, família, barulho
O Diabo Veste Prada ; Carreira ; moda, chefe, revista, roupa, assistente
Meninas Malvadas ; Popularidade ; rosa, escola, Regina, grupo, adolescente
As Branquelas ; Disfarce ; irmãs, loiras, agentes, comédia, irmãos
Se Beber, Não Case ; Memória ; casamento, Vegas, amigos, ressaca, despedida
Minha Mãe é uma Peça ; Independência ; Hermínia, Paulo, Gustavo, filhos, comédia
O Auto da Compadecida ; Julgamento ; Chicó, Grilo, Nordeste, João, Suassuna
Cidade de Deus ; Fotografia ; favela, Rio, crime, Buscapé, tráfico
Tropa de Elite ; Pressão ; polícia, BOPE, Nascimento, capitão, favela
Central do Brasil ; Correspondência ; estação, carta, viagem, menino, Dora
Ainda Estou Aqui ; Ausência ; ditadura, família, Eunice, Rubens, Brasil
Friends ; Convivência ; amigos, café, apartamento, Rachel, Ross
How I Met Your Mother ; Relato ; Ted, mãe, amigos, Barney, guarda-chuva
The Big Bang Theory ; Vizinhança ; Sheldon, nerd, física, cientista, Penny
The Office ; Constrangimento ; escritório, papel, chefe, Michael, trabalho
Brooklyn Nine-Nine ; Competição ; polícia, delegacia, Jake, detetive, comédia
Modern Family ; Gerações ; família, comédia, casa, filhos, casal
Um Maluco no Pedaço ; Mudança ; Will, Smith, Bel-Air, tio, primo
Todo Mundo Odeia o Chris ; Adolescência ; Rochelle, escola, família, Greg, Brooklyn
Eu, a Patroa e as Crianças ; Educação ; Michael, família, filhos, comédia, pai
A Grande Família ; Cotidiano ; Lineu, Nenê, Agostinho, Bebel, Globo
Avenida Brasil ; Vingança ; Carminha, Nina, novela, lixão, Tufão
O Clone ; Identidade ; Jade, Lucas, novela, Marrocos, cópia
Rebelde ; Uniforme ; escola, banda, México, novela, RBD
Carrossel ; Amizade ; escola, professora, Helena, Cirilo, novela
Chiquititas ; Convivência ; orfanato, crianças, novela, Mili, meninas
Stranger Things ; Desaparecimento ; Eleven, invertido, mundo, monstro, Hawkins
Round 6 ; Dívida ; jogo, coreano, boneca, dinheiro, sobrevivência
La Casa de Papel ; Resistência ; roubo, Professor, máscara, vermelho, banco
Breaking Bad ; Transformação ; química, professor, droga, Walter, câncer
Better Call Saul ; Atalho ; advogado, Jimmy, crime, Walter, tribunal
Game of Thrones ; Sucessão ; dragão, trono, inverno, reino, Stark
The Walking Dead ; Sobrevivência ; zumbi, morto, apocalipse, Rick, grupo
The Last of Us ; Escolta ; fungo, Joel, Ellie, jogo, infectado
Lost ; Coincidência ; ilha, avião, queda, sobreviventes, mistério
Prison Break ; Projeto ; prisão, fuga, irmão, tatuagem, Michael
Grey’s Anatomy ; Plantão ; hospital, médico, Meredith, cirurgia, romance
Dr. House ; Enigma ; médico, hospital, bengala, doença, diagnóstico
Black Mirror ; Consequências ; tecnologia, futuro, episódio, sociedade, tela
Dark ; Ciclo ; tempo, Alemanha, viagem, caverna, família
Os Simpsons ; Sátira ; amarelo, Homer, Bart, família, desenho
`;

export const DICTIONARY_SEED: DictionaryEntry[] = parseBulkText(SEED_TEXT, '');

/** O mesmo texto da lista inicial, para a migração. */
export const DICTIONARY_SEED_TEXT = SEED_TEXT.trim();
