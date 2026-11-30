module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    // Permite importar as migrações .sql geradas pelo drizzle-kit como string.
    plugins: [['inline-import', { extensions: ['.sql'] }]],
  };
};
