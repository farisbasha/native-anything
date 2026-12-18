import React from 'react';
import * as SplashScreen from 'expo-splash-screen';
import { BackHandler, Image, Linking, Platform, StyleSheet, Text, View } from 'react-native';
import { ReactReduxContext } from 'react-redux';
import { COLOR_PRIMARY } from '../../constants';
import withColorScheme from '../../utils/withColorScheme';
import withViewportUnits from '../../utils/withViewportUnits';
import withI18n from '../../i18n';
import Layout from '../widgets/Layout';
import { transformDataStructure } from './Dashboard/actions';
import { setVersionDataStructure } from './Settings/actions';
import { configurePushNotifications } from './Settings/logic';
import { openRwaRoute } from '../../rwaRoute';

class Splash extends React.Component {
  constructor(props, context) {
    super(props, context);
  }

  componentDidMount() {
    // react-native-splash-screen hide() -> expo-splash-screen hideAsync() (kept up by preventAutoHideAsync in index.js)
    SplashScreen.hideAsync().catch(() => {});

    const {
      store: { dispatch, getState },
    } = this.context;
    const { navigation } = this.props;

    dispatch(configurePushNotifications(navigation));

    const {
      app: { showKeyWelcome: showKeyWelcomeApp, versionDataStructure: versionDataStructureApp },
      settings: { showKeyWelcome: showKeyWelcomeSettings, versionDataStructure: versionDataStructureSettings },
    } = getState();

    (async () => {
      if (versionDataStructureApp !== versionDataStructureSettings) {
        dispatch(transformDataStructure());
        dispatch(setVersionDataStructure(versionDataStructureApp));

        await new Promise((resolve) => setTimeout(resolve, 1000));
      }

      const showWelcomeScreen = showKeyWelcomeApp !== showKeyWelcomeSettings;

      await new Promise((resolve) => setTimeout(resolve, Platform.OS === 'ios' ? 1500 : 1000));

      if (showWelcomeScreen) {
        navigation.navigateDeprecated('Welcome');
      } else {
        navigation.navigateDeprecated('App');
        // proof route hook, same as the original's build-time patch: coronikaexpo://<screen>
        openRwaRoute(await Linking.getInitialURL(), navigation, dispatch);
      }

      this._unsubscribe = navigation.addListener('state', (e) => {
        if (e?.data?.state?.history?.length === 1) {
          BackHandler.exitApp();
        }
      });
    })();
  }

  componentWillUnmount() {
    if (this._unsubscribe) {
      this._unsubscribe();
    }
  }

  styles = StyleSheet.create({
    logoSupport: {
      height: this.props.vw(20),
      width: this.props.vw(50),
    },
    text: {
      fontFamily: this.props.fontFamilyBold,
      fontSize: this.props.vw(12),
    },
    textSupport: {
      color: '#000000',
      fontFamily: this.props.fontFamilyRegular,
      fontSize: this.props.vw(3.2),
      lineHeight: this.props.vw(6.5),
    },
    view: {
      alignItems: 'center',
      flex: 1,
      flexDirection: 'column',
      height: '100%',
      justifyContent: 'center',
    },
    viewSupport: {
      alignItems: 'center',
      bottom: 0,
      flex: 1,
      flexDirection: 'column',
      height: this.props.vw(40),
      justifyContent: 'center',
      left: 0,
      position: 'absolute',
      right: 0,
      width: this.props.vw(100),
    },
  });

  render() {
    const { colors, colorScheme, __ } = this.props;

    const styles = {
      ...this.styles,
      text: {
        ...this.styles.text,
        color: colors.TEXT_ALT,
      },
    };

    const statusBarStyle = colorScheme === 'dark' ? 'dark-content' : 'light-content';

    return (
      <Layout backgroundColor={COLOR_PRIMARY} hideHelperViews statusBarStyle={statusBarStyle}>
        <View style={styles.view}>
          <Text style={styles.text}>coronika</Text>

          {Platform.OS === 'ios' && (
            <View style={styles.viewSupport}>
              <Text style={styles.textSupport}>{__('splash-screen.supported-by.headline').toLowerCase()}</Text>
              <Image
                resizeMode={'contain'}
                source={require('../../assets/images/logo_bjoern-steiger-stiftung.png')}
                style={styles.logoSupport}
              />
            </View>
          )}
        </View>
      </Layout>
    );
  }
}

Splash.contextType = ReactReduxContext;

export default withColorScheme(withI18n(withViewportUnits(Splash)));
