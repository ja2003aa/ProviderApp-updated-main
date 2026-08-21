const { getDefaultConfig } = require('@expo/metro-config');

const config = getDefaultConfig(__dirname);

// Provider app uses 8084 (customer app uses 8083).
config.server = {
  ...config.server,
  port: 8084,
};

module.exports = config;
