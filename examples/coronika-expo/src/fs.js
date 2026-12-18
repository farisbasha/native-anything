// The part of react-native-fs (2.16) and react-native-share (4.1) that the export screen calls, written on
// expo-file-system (legacy API), expo-asset and expo-sharing, so the call sites stay as they were.
import { Asset } from 'expo-asset';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';

const stripScheme = (uri) => uri.replace(/^file:\/\//, '').replace(/\/$/, '');
const toUri = (path) => (path.startsWith('file://') || path.startsWith('content://') ? path : `file://${path}`);

// The fonts the PDF embeds: on Android the original read them from the APK's assets/fonts (react-native.config.js
// assets); the port bundles them as Metro assets instead.
const FONT_MODULES = {
  'DejaVuSansMono-Bold.ttf': require('./assets/fonts/DejaVuSansMono-Bold.ttf'),
  'DejaVuSansMono.ttf': require('./assets/fonts/DejaVuSansMono.ttf'),
  'JetBrainsMono-Bold.ttf': require('./assets/fonts/JetBrainsMono-Bold.ttf'),
  'JetBrainsMono-Regular.ttf': require('./assets/fonts/JetBrainsMono-Regular.ttf'),
  'NotoSansJP-Regular.otf': require('./assets/fonts/NotoSansJP-Regular.otf'),
  'NotoSansSC-Regular.otf': require('./assets/fonts/NotoSansSC-Regular.otf'),
  'NotoSansSinhala-Regular.ttf': require('./assets/fonts/NotoSansSinhala-Regular.ttf'),
};

const encodingOf = (encoding) => (encoding === 'base64' ? FileSystem.EncodingType.Base64 : FileSystem.EncodingType.UTF8);

export const RNFS = {
  DocumentDirectoryPath: stripScheme(FileSystem.documentDirectory),

  async readDir(dir) {
    const names = await FileSystem.readDirectoryAsync(toUri(dir));
    return Promise.all(
      names.map(async (name) => {
        const info = await FileSystem.getInfoAsync(toUri(`${dir}/${name}`));
        return { name, path: `${dir}/${name}`, isFile: () => info.exists && !info.isDirectory };
      })
    );
  },

  unlink: (path) => FileSystem.deleteAsync(toUri(path), { idempotent: true }),

  writeFile: (path, content, encoding = 'utf8') =>
    FileSystem.writeAsStringAsync(toUri(path), content, { encoding: encodingOf(encoding) }),

  readFile: (path, encoding = 'utf8') => FileSystem.readAsStringAsync(toUri(path), { encoding: encodingOf(encoding) }),

  async readFileAssets(path, encoding = 'utf8') {
    const asset = Asset.fromModule(FONT_MODULES[path.replace(/^fonts\//, '')]);
    await asset.downloadAsync();
    return FileSystem.readAsStringAsync(asset.localUri, { encoding: encodingOf(encoding) });
  },
};

// Android 10+ has no writable Downloads path for an app that targets a current SDK: the copy goes through the Storage
// Access Framework (the user picks the folder once), which is what WRITE_EXTERNAL_STORAGE + DownloadDirectoryPath did.
export const saveToDownloads = async (path, filename, mimeType) => {
  const saf = FileSystem.StorageAccessFramework;
  const permission = await saf.requestDirectoryPermissionsAsync();
  if (!permission.granted) return 'denied';
  const target = await saf.createFileAsync(permission.directoryUri, filename, mimeType);
  const content = await FileSystem.readAsStringAsync(toUri(path), { encoding: FileSystem.EncodingType.Base64 });
  await FileSystem.writeAsStringAsync(target, content, { encoding: FileSystem.EncodingType.Base64 });
  return 'granted';
};

export const Share = {
  open: ({ title, type, url }) => Sharing.shareAsync(toUri(url), { dialogTitle: title, mimeType: type }),
};
