/**
 * Lista inicial do dicionário (RF-08.4). As migrações 0015, 0027, 0034, 0039 e 0040 deixam o
 * banco com estas mesmas palavras; "Restaurar lista inicial" devolve as que faltam.
 * Formato de cada linha: `palavra ; dica ; proibida1, proibida2` (RF-08.2).
 */

import { parseBulkText, type DictionaryEntry } from './dictionary';

const SEED_TEXT = `
# Animais
Cachorro ; Estimação ; latir, osso, coleira
Gato ; Bigode ; miar, rato, felino
Cavalo ; Fazenda ; sela, galopar, crina
Vaca ; Pasto ; leite, mugir, boi
Galinha ; Quintal ; ovo, pena, cacarejar
Porco ; Lama ; chiqueiro, bacon, focinho
Leão ; Juba ; rei, selva, rugir
Elefante ; Grande ; tromba, marfim, orelha
Girafa ; Altura ; pescoço, manchas, savana
Macaco ; Galho ; banana, pular, primata
Jacaré ; Pântano ; dentes, rio, réptil
Tubarão ; Barbatana ; mar, dentes, peixe
Baleia ; Oceano ; azul, mamífero, jato
Golfinho ; Esperto ; mar, nadar, sorriso
Tartaruga ; Devagar ; casco, lenta, ovos
Coelho ; Orelhas ; cenoura, pular, páscoa
Papagaio ; Colorido ; falar, penas, verde
Coruja ; Noite ; olhos, piar, sábia
Abelha ; Flor ; mel, picada, colmeia
Formiga ; Trabalho ; pequena, formigueiro, açúcar
Borboleta ; Jardim ; asas, lagarta, casulo
Cobra ; Rastejar ; veneno, réptil, picada
Sapo ; Lagoa ; pular, verde, princesa
Pinguim ; Gelo ; frio, polo, preto e branco
Urso ; Hibernar ; mel, floresta, pelúcia
Lobo ; Matilha ; uivar, lua, chapeuzinho
Tatu ; Bola ; casco, cavar, buraco
Capivara ; Rio ; roedor, grande, Curitiba
Onça ; Pintada ; felino, Pantanal, caçar
Bicho-preguiça ; Lento ; árvore, dormir, garras

# Comidas
Pizza ; Fatia ; queijo, massa, forno
Feijoada ; Sábado ; feijão, porco, laranja
Brigadeiro ; Festa ; chocolate, granulado, doce
Pão de queijo ; Mineiro ; queijo, forno, polvilho
Coxinha ; Salgado ; frango, massa, frito
Pastel ; Feira ; massa, frito, caldo de cana
Pipoca ; Cinema ; milho, estourar, manteiga
Sorvete ; Gelado ; casquinha, verão, sabor
Hambúrguer ; Lanche ; pão, carne, queijo
Açaí ; Tigela ; roxo, granola, fruta
Churrasco ; Domingo ; carne, espeto, brasa
Lasanha ; Camadas ; massa, molho, queijo
Arroz ; Branco ; feijão, panela, grão
Ovo frito ; Café da manhã ; gema, frigideira, galinha
Bolo de cenoura ; Cobertura ; chocolate, laranja, forno
Tapioca ; Nordeste ; mandioca, goma, recheio
Paçoca ; Junina ; amendoim, doce, rolha
Pamonha ; Milho ; palha, doce, curau
Acarajé ; Bahia ; dendê, feijão, camarão
Cuscuz ; Vapor ; milho, flocos, nordeste
Macarrão ; Molho ; massa, italiano, espaguete
Sushi ; Japonês ; arroz, peixe, alga
Banana ; Amarela ; macaco, casca, fruta
Melancia ; Verão ; vermelha, sementes, verde
Abacaxi ; Coroa ; amarelo, espinhos, azedo
Chocolate ; Cacau ; doce, barra, páscoa
Café ; Manhã ; xícara, preto, cafeína
Bolacha ; Pacote ; biscoito, recheio, crocante
Salada ; Verde ; alface, tomate, dieta
Batata frita ; Crocante ; palito, óleo, ketchup

# Objetos
Guarda-chuva ; Molhado ; chuva, abrir, cabo
Óculos ; Rosto ; lentes, ver, armação
Relógio ; Pulso ; horas, ponteiro, tempo
Celular ; Bolso ; telefone, tela, ligar
Chave ; Porta ; abrir, fechadura, chaveiro
Tesoura ; Cortar ; lâmina, papel, ponta
Escova de dentes ; Banheiro ; pasta, dentes, cerdas
Travesseiro ; Cama ; dormir, fronha, macio
Espelho ; Reflexo ; vidro, imagem, banheiro
Vela ; Aniversário ; fogo, cera, apagar
Lanterna ; Escuro ; luz, pilha, acender
Mochila ; Escola ; costas, alças, bolsa
Garrafa ; Líquido ; água, tampa, vidro
Panela ; Cozinha ; fogão, cozinhar, tampa
Geladeira ; Frio ; gelo, comida, freezer
Televisão ; Sala ; controle, canal, tela
Bicicleta ; Pedal ; rodas, andar, guidão
Cadeira ; Sentar ; pernas, mesa, encosto
Livro ; Páginas ; ler, capa, biblioteca
Lápis ; Escrever ; grafite, borracha, apontador
Bola ; Redonda ; futebol, chutar, jogo
Chapéu ; Cabeça ; aba, sol, boné
Sapato ; Pé ; cadarço, calçar, sola
Martelo ; Prego ; bater, ferramenta, madeira
Guitarra ; Banda ; cordas, rock, tocar
Pente ; Cabelo ; dentes, pentear, escova
Vassoura ; Limpar ; chão, varrer, bruxa
Ventilador ; Calor ; vento, hélice, ar
Controle remoto ; Sofá ; televisão, botão, pilha
Cofrinho ; Moedas ; porquinho, dinheiro, guardar

# Profissões
Médico ; Hospital ; doente, remédio, consulta
Professor ; Escola ; aula, aluno, ensinar
Bombeiro ; Sirene ; fogo, incêndio, mangueira
Policial ; Viatura ; ladrão, prender, farda
Cozinheiro ; Avental ; comida, restaurante, panela
Dentista ; Sorriso ; dente, boca, cárie
Motorista ; Volante ; dirigir, carro, ônibus
Pedreiro ; Obra ; tijolo, cimento, construir
Jardineiro ; Plantas ; flor, jardim, regar
Padeiro ; Madrugada ; pão, forno, farinha
Piloto ; Cabine ; avião, voar, corrida
Astronauta ; Espaço ; foguete, Lua, planeta
Veterinário ; Bichos ; animal, cachorro, médico
Cabeleireiro ; Tesoura ; cabelo, cortar, salão
Carteiro ; Cartas ; correio, entregar, envelope
Garçom ; Bandeja ; restaurante, mesa, servir
Advogado ; Tribunal ; lei, juiz, defender
Fotógrafo ; Câmera ; foto, retrato, flash
Palhaço ; Circo ; rir, nariz, engraçado
Mecânico ; Oficina ; carro, consertar, motor
Pescador ; Barco ; peixe, rede, mar
Costureira ; Agulha ; roupa, linha, costurar
Juiz de futebol ; Apito ; cartão, falta, jogo
Eletricista ; Fios ; luz, choque, tomada
Salva-vidas ; Praia ; afogar, mar, piscina

# Ações para mímica
Escovar os dentes ; Manhã ; boca, pasta, escova
Dirigir ; Carro ; volante, motorista, rua
Nadar ; Água ; piscina, mar, braçada
Dançar ; Música ; ritmo, festa, corpo
Pescar ; Vara ; peixe, anzol, isca
Cozinhar ; Panela ; comida, fogão, receita
Tirar foto ; Câmera ; celular, imagem, sorrir
Andar de bicicleta ; Pedal ; pedalar, roda, capacete
Jogar boliche ; Pinos ; bola, pista, strike
Pular corda ; Brincadeira ; saltar, criança, bater
Tocar violão ; Cordas ; música, instrumento, dedo
Lavar louça ; Pia ; prato, sabão, esponja
Passar roupa ; Ferro ; quente, camisa, amassado
Dormir ; Cama ; sono, sonhar, noite
Espirrar ; Gripe ; nariz, atchim, saúde
Tomar banho ; Chuveiro ; água, sabonete, toalha
Chutar a bola ; Gol ; pé, futebol, jogador
Pintar parede ; Rolo ; tinta, cor, casa
Plantar ; Terra ; semente, muda, regar
Remar ; Canoa ; barco, remo, rio
Surfar ; Onda ; prancha, mar, praia
Malhar ; Academia ; peso, músculo, exercício
Ler jornal ; Notícia ; papel, revista, letra
Trocar pneu ; Estrada ; carro, furado, macaco
Fazer bolo ; Forno ; massa, farinha, aniversário
Abrir guarda-chuva ; Chuva ; molhar, sombrinha, vento
Andar a cavalo ; Rédea ; galopar, montar, sela
Andar de patins ; Rodinhas ; deslizar, cair, pista
Andar de skate ; Rampa ; manobra, prancha, roda
Andar na corda bamba ; Equilíbrio ; circo, altura, cair
Aplaudir ; Plateia ; palma, bater, show
Arrumar a cama ; Lençol ; dormir, quarto, cobertor
Assistir a um filme de terror ; Susto ; medo, cinema, grito
Assoprar velas ; Aniversário ; bolo, apagar, parabéns
Atender o telefone ; Alô ; celular, ligar, falar
Boxear ; Luva ; soco, luta, ringue
Bocejar ; Sono ; boca, cansado, abrir
Brincar de cabo de guerra ; Times ; corda, puxar, força
Brincar de estátua ; Parado ; congelar, música, mexer
Caçar uma mosca ; Zumbido ; inseto, matar, voar
Calçar meias ; Pé ; sapato, vestir, frio
Carregar uma caixa pesada ; Mudança ; peso, força, costas
Chorar ; Tristeza ; lágrima, olho, lenço
Colocar lente de contato ; Olho ; óculos, enxergar, dedo
Comer macarrão ; Garfo ; massa, molho, enrolar
Comer pimenta ; Ardido ; boca, água, picante
Cortar cebola ; Lágrima ; chorar, faca, cozinha
Cortar o cabelo ; Tesoura ; salão, barbeiro, pente
Costurar ; Linha ; agulha, roupa, botão
Desarmar uma bomba ; Fio ; explodir, tempo, cortar
Dar banho no cachorro ; Shampoo ; água, molhado, animal
Descascar banana ; Fruta ; casca, macaco, comer
Empurrar um carro ; Enguiçado ; força, motor, rua
Encher um balão ; Fôlego ; soprar, festa, estourar
Escalar uma montanha ; Corda ; subir, pedra, altura
Esquiar ; Neve ; gelo, frio, descer
Fazer a barba ; Espelho ; rosto, lâmina, espuma
Fazer flexão ; Chão ; braço, exercício, academia
Fazer ioga ; Calma ; respirar, alongar, posição
Fazer mágica ; Cartola ; coelho, truque, varinha
Fazer uma selfie ; Sorriso ; foto, celular, câmera
Fugir de abelhas ; Enxame ; correr, picada, mel
Jogar basquete ; Cesta ; bola, quadra, arremesso
Jogar tênis ; Raquete ; bola, quadra, rede
Jogar videogame ; Controle ; console, botão, tela
Lutar com espada ; Duelo ; pirata, cavaleiro, esgrima
Maquiar-se ; Batom ; rosto, espelho, sombra
Martelar um prego ; Parede ; martelo, dedo, madeira
Mergulhar ; Fundo ; mar, água, nadar
Pedir carona ; Polegar ; estrada, carro, viagem
Pegar um ônibus lotado ; Aperto ; transporte, passageiro, ponto
Pentear o cabelo ; Escova ; pente, cabeça, espelho
Procurar as chaves ; Bolso ; porta, perder, achar
Regar as plantas ; Regador ; água, flor, jardim
Soltar pipa ; Vento ; linha, céu, papagaio
Subir uma escada ; Degrau ; andar, descer, altura
Tirar leite da vaca ; Balde ; ordenhar, fazenda, teta
Tocar bateria ; Baqueta ; música, tambor, barulho
Tocar piano ; Teclas ; música, dedo, instrumento
Trocar uma fralda ; Bebê ; cocô, limpar, talco
Varrer a casa ; Vassoura ; chão, pó, limpar

# Lugares
Padaria ; Manhã ; pão, café, padeiro
Pastelaria ; Fritura ; pastel, queijo
Churrascaria ; Rodízio ; carne, espeto, garçom
Sorveteria ; Verão ; sorvete, casquinha, gelado
Feira livre ; Barracas ; fruta, verdura, rua
Festa junina ; Fogueira ; quadrilha, milho, caipira
Desfile de escola de samba ; Fantasia ; Carnaval, avenida
Casamento ; Festa ; noiva, igreja, aliança
Aniversário infantil ; Bolo ; parabéns, vela
Campinho de futebol ; Bola ; gol, jogar, grama
Estádio em dia de clássico ; Torcida ; futebol, time
Quiosque na praia ; Areia ; mar, coco, sol
Cachoeira ; Água ; queda, rio, pedra
Fazenda ; Animais ; vaca, campo, sítio
Acampamento ; Barraca ; fogueira, mato, dormir
Zoológico ; Jaulas ; animal, leão, bicho
Aquário ; Peixes ; tubarão, água, vidro
Parque de diversões ; Brinquedos ; montanha-russa, criança
Cinema ; Tela ; filme, pipoca, ingresso
Museu ; Arte ; quadro, antigo, exposição
Biblioteca ; Silêncio ; livro, ler, estante
Shopping ; Lojas ; compras, vitrine
Rodoviária ; Viagem ; ônibus, passagem, mala
Metrô na hora do rush ; Lotado ; trem, estação
Academia ; Suor ; peso, músculo, malhar
Salão de beleza ; Cabelo ; unha, cortar
Farmácia ; Remédio ; doente, receita, comprar
Consultório do dentista ; Cadeira ; dente, boca
Pet shop ; Banho ; cachorro, ração, animal
Corpo de bombeiros ; Sirene ; fogo, incêndio

# Personagens
Batman ; Morcego ; Robin, Coringa, Gotham
Homem-Aranha ; Teia ; Peter Parker, prédio
Superman ; Capa ; criptonita, voar
Mulher-Maravilha ; Laço ; amazona, tiara
Hulk ; Verde ; forte, raiva, esmagar
Harry Potter ; Bruxo ; Hogwarts, varinha
Shrek ; Pântano ; ogro, burro, Fiona
Mickey Mouse ; Orelhas ; rato, Disney, Minnie
Bob Esponja ; Fundo do mar ; Patrick, amarelo
Pikachu ; Choque ; Pokémon, amarelo, Ash
Mario ; Encanador ; Luigi, bigode, cogumelo
Sonic ; Velocidade ; azul, ouriço, correr
Branca de Neve ; Maçã ; anões, bruxa, espelho
Cinderela ; Sapatinho ; baile, meia-noite
Chapeuzinho Vermelho ; Lobo ; vovó, cesta
Pinóquio ; Nariz ; mentira, madeira
Peter Pan ; Voar ; Sininho, Gancho
Saci ; Gorro ; perna, cachimbo, redemoinho
Curupira ; Pés ; floresta, folclore, trás
Mônica ; Coelho ; dentuça, Sansão, Cebolinha
Cebolinha ; Plano ; Mônica, cabelo
Chaves ; Barril ; vila, Quico
Chapolin ; Marreta ; herói, anteninhas
Pica-Pau ; Bico ; pássaro, risada, madeira
Scooby-Doo ; Mistério ; cachorro, Salsicha, fantasma
Homer Simpson ; Rosquinha ; Bart, cerveja
Darth Vader ; Respiração ; Star Wars, Luke, capacete
Elsa ; Gelo ; Frozen, Anna, rainha
Buzz Lightyear ; Espaço ; Woody, brinquedo
Papai Noel ; Presentes ; Natal, barba, rena
Sherlock Holmes ; Lupa ; detetive, Watson
Drácula ; Sangue ; vampiro, morcego, caixão
`;

export const DICTIONARY_SEED: DictionaryEntry[] = parseBulkText(SEED_TEXT, '');

/** O mesmo texto da lista inicial, para a migração. */
export const DICTIONARY_SEED_TEXT = SEED_TEXT.trim();
