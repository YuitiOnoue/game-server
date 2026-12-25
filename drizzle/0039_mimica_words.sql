-- Mais palavras na categoria "Ações para mímica" (RF-08.4, MIM-01.2). As mesmas de src/domain/dictionary-seed.ts.
-- Só para quem ainda tem alguma palavra da categoria: quem a apagou não a recebe de volta. Uma palavra
-- que o usuário já escreveu fica como está.
WITH seed(text, hint, forbidden) AS (VALUES
('Abrir guarda-chuva', 'Chuva', '["molhar","sombrinha","vento"]'),
('Andar a cavalo', 'Rédea', '["galopar","montar","sela"]'),
('Andar de patins', 'Rodinhas', '["deslizar","cair","pista"]'),
('Andar de skate', 'Rampa', '["manobra","prancha","roda"]'),
('Andar na corda bamba', 'Equilíbrio', '["circo","altura","cair"]'),
('Aplaudir', 'Plateia', '["palma","bater","show"]'),
('Arrumar a cama', 'Lençol', '["dormir","quarto","cobertor"]'),
('Assistir a um filme de terror', 'Susto', '["medo","cinema","grito"]'),
('Assoprar velas', 'Aniversário', '["bolo","apagar","parabéns"]'),
('Atender o telefone', 'Alô', '["celular","ligar","falar"]'),
('Boxear', 'Luva', '["soco","luta","ringue"]'),
('Bocejar', 'Sono', '["boca","cansado","abrir"]'),
('Brincar de cabo de guerra', 'Times', '["corda","puxar","força"]'),
('Brincar de estátua', 'Parado', '["congelar","música","mexer"]'),
('Caçar uma mosca', 'Zumbido', '["inseto","matar","voar"]'),
('Calçar meias', 'Pé', '["sapato","vestir","frio"]'),
('Carregar uma caixa pesada', 'Mudança', '["peso","força","costas"]'),
('Chorar', 'Tristeza', '["lágrima","olho","lenço"]'),
('Colocar lente de contato', 'Olho', '["óculos","enxergar","dedo"]'),
('Comer macarrão', 'Garfo', '["massa","molho","enrolar"]'),
('Comer pimenta', 'Ardido', '["boca","água","picante"]'),
('Cortar cebola', 'Lágrima', '["chorar","faca","cozinha"]'),
('Cortar o cabelo', 'Tesoura', '["salão","barbeiro","pente"]'),
('Costurar', 'Linha', '["agulha","roupa","botão"]'),
('Desarmar uma bomba', 'Fio', '["explodir","tempo","cortar"]'),
('Dar banho no cachorro', 'Shampoo', '["água","molhado","animal"]'),
('Descascar banana', 'Fruta', '["casca","macaco","comer"]'),
('Empurrar um carro', 'Enguiçado', '["força","motor","rua"]'),
('Encher um balão', 'Fôlego', '["soprar","festa","estourar"]'),
('Escalar uma montanha', 'Corda', '["subir","pedra","altura"]'),
('Esquiar', 'Neve', '["gelo","frio","descer"]'),
('Fazer a barba', 'Espelho', '["rosto","lâmina","espuma"]'),
('Fazer flexão', 'Chão', '["braço","exercício","academia"]'),
('Fazer ioga', 'Calma', '["respirar","alongar","posição"]'),
('Fazer mágica', 'Cartola', '["coelho","truque","varinha"]'),
('Fazer uma selfie', 'Sorriso', '["foto","celular","câmera"]'),
('Fugir de abelhas', 'Enxame', '["correr","picada","mel"]'),
('Jogar basquete', 'Cesta', '["bola","quadra","arremesso"]'),
('Jogar tênis', 'Raquete', '["bola","quadra","rede"]'),
('Jogar videogame', 'Controle', '["console","botão","tela"]'),
('Lutar com espada', 'Duelo', '["pirata","cavaleiro","esgrima"]'),
('Maquiar-se', 'Batom', '["rosto","espelho","sombra"]'),
('Martelar um prego', 'Parede', '["martelo","dedo","madeira"]'),
('Mergulhar', 'Fundo', '["mar","água","nadar"]'),
('Pedir carona', 'Polegar', '["estrada","carro","viagem"]'),
('Pegar um ônibus lotado', 'Aperto', '["transporte","passageiro","ponto"]'),
('Pentear o cabelo', 'Escova', '["pente","cabeça","espelho"]'),
('Procurar as chaves', 'Bolso', '["porta","perder","achar"]'),
('Regar as plantas', 'Regador', '["água","flor","jardim"]'),
('Soltar pipa', 'Vento', '["linha","céu","papagaio"]'),
('Subir uma escada', 'Degrau', '["andar","descer","altura"]'),
('Tirar leite da vaca', 'Balde', '["ordenhar","fazenda","teta"]'),
('Tocar bateria', 'Baqueta', '["música","tambor","barulho"]'),
('Tocar piano', 'Teclas', '["música","dedo","instrumento"]'),
('Trocar uma fralda', 'Bebê', '["cocô","limpar","talco"]'),
('Varrer a casa', 'Vassoura', '["chão","pó","limpar"]')
)
INSERT INTO dictionary_words (text, category, hint, forbidden)
SELECT seed.text, 'Ações para mímica', seed.hint, seed.forbidden
FROM seed
WHERE EXISTS (SELECT 1 FROM dictionary_words WHERE category = 'Ações para mímica')
  AND NOT EXISTS (
    SELECT 1 FROM dictionary_words AS word
    WHERE word.category = 'Ações para mímica' AND lower(word.text) = lower(seed.text)
  );
