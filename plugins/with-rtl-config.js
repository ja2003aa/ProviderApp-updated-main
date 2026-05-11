const { withMainActivity, withAppDelegate } = require('@expo/config-plugins');

/**
 * Config plugin: Arabic locale + RTL layout on Android before RN starts.
 * Must stay aligned with I18nManager (forceRTL) in app/_layout.tsx.
 */
function withAndroidRTL(config) {
  return withMainActivity(config, (config) => {
    let mainActivity = config.modResults.contents;

    // Already RTL (new or migrated)
    if (
      mainActivity.includes('java.util.Locale("ar", "SA")') &&
      mainActivity.includes('LAYOUT_DIRECTION_RTL')
    ) {
      return config;
    }

    // Older projects: locale block forced LTR — switch to RTL without duplicating the block
    if (
      mainActivity.includes('java.util.Locale("ar", "SA")') &&
      mainActivity.includes('LAYOUT_DIRECTION_LTR')
    ) {
      config.modResults.contents = mainActivity.replace(
        /LAYOUT_DIRECTION_LTR/g,
        'LAYOUT_DIRECTION_RTL',
      );
      return config;
    }

    // Find the super.onCreate line and add locale setting before it
    const localeCode = `    // Arabic locale + RTL layout BEFORE super.onCreate
    val locale = java.util.Locale("ar", "SA")
    java.util.Locale.setDefault(locale)
    val config = resources.configuration
    config.setLocale(locale)
    
    if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.JELLY_BEAN_MR1) {
      config.layoutDirection = android.view.View.LAYOUT_DIRECTION_RTL
    }
    
    if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.N) {
      createConfigurationContext(config)
    } else {
      @Suppress("DEPRECATION")
      resources.updateConfiguration(config, resources.displayMetrics)
    }
    
    if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.JELLY_BEAN_MR1) {
      window.decorView.layoutDirection = android.view.View.LAYOUT_DIRECTION_RTL
    }
    
`;

    // Insert before super.onCreate(null) but after setTheme
    const updatedContent = mainActivity.replace(
      /(\s+setTheme\(R\.style\.AppTheme\);)/,
      `$1\n${localeCode}`
    );

    config.modResults.contents = updatedContent;
    return config;
  });
}

function withiOSRTL(config) {
  return withAppDelegate(config, (config) => {
    const appDelegate = config.modResults.contents;

    // Check if we've already added the locale code
    if (appDelegate.includes('Force Arabic locale')) {
      return config;
    }

    // Add locale setting at the start of didFinishLaunchingWithOptions
    const localeCode = `    // Arabic locale (RTL via React Native I18nManager + Android config plugin)
    let arLocale = Locale(identifier: "ar_SA")
    UserDefaults.standard.set([arLocale.identifier], forKey: "AppleLanguages")
    UserDefaults.standard.synchronize()
    
`;

    // Insert after the method signature and opening brace
    const updatedContent = appDelegate.replace(
      /(didFinishLaunchingWithOptions launchOptions: \[UIApplication\.LaunchOptionsKey: Any\]\? = nil\s*\)\s*->\s*Bool\s*{)/,
      `$1\n${localeCode}`
    );

    config.modResults.contents = updatedContent;
    return config;
  });
}

/**
 * Main plugin function
 */
module.exports = function withRTLConfig(config) {
  config = withAndroidRTL(config);
  config = withiOSRTL(config);
  return config;
};
