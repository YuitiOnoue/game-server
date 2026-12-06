module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    // Permite importar como string as migrações .sql geradas pelo drizzle-kit e o
    // CHANGELOG.md da tela Novidades (RNF-10). O Metro guarda em cache o arquivo que
    // importa: depois de mudar um deles, rode `npx expo start -c`.
    plugins: [['inline-import', { extensions: ['.sql', '.md'] }]],
  };
};
