/**
 * Lista inicial do dicionário (RF-08.4). A migração 0015 insere estas mesmas
 * palavras; "Restaurar lista inicial" devolve as que faltam.
 * Formato de cada linha: `palavra ; dica ; proibida1, proibida2` (RF-08.2).
 */

import { parseBulkText, type DictionaryEntry } from './dictionary';

const SEED_TEXT = `
# Animais
Cachorro ; Estimação ; latir, osso, coleira
Gato ; Bigode ; miar, rato, felino
Cavalo ; Fazenda ; cela, galopar, crina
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
Médico ; Hospital
Professor ; Escola
Bombeiro ; Sirene
Policial ; Viatura
Cozinheiro ; Avental
Dentista ; Sorriso
Motorista ; Volante
Pedreiro ; Obra
Jardineiro ; Plantas
Padeiro ; Madrugada
Piloto ; Cabine
Astronauta ; Espaço
Veterinário ; Bichos
Cabeleireiro ; Tesoura
Carteiro ; Cartas
Garçom ; Bandeja
Advogado ; Tribunal
Fotógrafo ; Câmera
Palhaço ; Circo
Mecânico ; Oficina
Pescador ; Barco
Costureira ; Agulha
Juiz de futebol ; Apito
Eletricista ; Fios
Salva-vidas ; Praia

# Ações para mímica
Escovar os dentes ; Manhã
Dirigir ; Carro
Nadar ; Água
Dançar ; Música
Pescar ; Vara
Cozinhar ; Panela
Tirar foto ; Câmera
Andar de bicicleta ; Pedal
Jogar boliche ; Pinos
Pular corda ; Brincadeira
Tocar violão ; Cordas
Lavar louça ; Pia
Passar roupa ; Ferro
Dormir ; Cama
Espirrar ; Gripe
Tomar banho ; Chuveiro
Chutar a bola ; Gol
Pintar parede ; Rolo
Plantar ; Terra
Remar ; Canoa
Surfar ; Onda
Malhar ; Academia
Ler jornal ; Notícia
Trocar pneu ; Estrada
Fazer bolo ; Forno

# Lugares
Padaria ; Manhã
Pastelaria ; Fritura
Churrascaria ; Rodízio
Sorveteria ; Verão
Feira livre ; Barracas
Festa junina ; Fogueira
Desfile de escola de samba ; Fantasia
Casamento ; Festa
Aniversário infantil ; Bolo
Campinho de futebol ; Bola
Estádio em dia de clássico ; Torcida
Quiosque na praia ; Areia
Cachoeira ; Água
Fazenda ; Animais
Acampamento ; Barraca
Zoológico ; Jaulas
Aquário ; Peixes
Parque de diversões ; Brinquedos
Cinema ; Tela
Museu ; Arte
Biblioteca ; Silêncio
Shopping ; Lojas
Rodoviária ; Viagem
Metrô na hora do rush ; Lotado
Academia ; Suor
Salão de beleza ; Cabelo
Farmácia ; Remédio
Consultório do dentista ; Cadeira
Pet shop ; Banho
Corpo de bombeiros ; Sirene

# Personagens
Batman ; Morcego
Homem-Aranha ; Teia
Superman ; Capa
Mulher-Maravilha ; Laço
Hulk ; Verde
Harry Potter ; Bruxo
Shrek ; Pântano
Mickey Mouse ; Orelhas
Bob Esponja ; Fundo do mar
Pikachu ; Choque
Mario ; Encanador
Sonic ; Velocidade
Branca de Neve ; Maçã
Cinderela ; Sapatinho
Chapeuzinho Vermelho ; Lobo
Pinóquio ; Nariz
Peter Pan ; Voar
Saci ; Gorro
Curupira ; Pés
Mônica ; Coelho
Cebolinha ; Plano
Chaves ; Barril
Chapolin ; Marreta
Pica-Pau ; Bico
Scooby-Doo ; Mistério
Homer Simpson ; Rosquinha
Darth Vader ; Respiração
Elsa ; Gelo
Buzz Lightyear ; Espaço
Papai Noel ; Presentes
Sherlock Holmes ; Lupa
Drácula ; Sangue
`;

export const DICTIONARY_SEED: DictionaryEntry[] = parseBulkText(SEED_TEXT, '');

/** O mesmo texto da lista inicial, para a migração. */
export const DICTIONARY_SEED_TEXT = SEED_TEXT.trim();
