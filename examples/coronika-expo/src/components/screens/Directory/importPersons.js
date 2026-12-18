import { Alert, PermissionsAndroid, Platform } from 'react-native';
import * as ExpoContacts from 'expo-contacts';

// react-native-contacts getAll() -> expo-contacts getContactsAsync(), mapped to the record shape the reducer stores
// (givenName, middleName, familyName, emailAddresses [{label, email}], phoneNumbers [{label, number}], recordID).
const Contacts = {
  getAll: async () => {
    const { data } = await ExpoContacts.getContactsAsync({
      fields: [ExpoContacts.Fields.Name, ExpoContacts.Fields.Emails, ExpoContacts.Fields.PhoneNumbers],
    });
    return data.map((c) => ({
      givenName: c.firstName,
      middleName: c.middleName,
      familyName: c.lastName,
      emailAddresses: (c.emails || []).map(({ label, email }) => ({ label, email })),
      phoneNumbers: (c.phoneNumbers || []).map(({ label, number }) => ({ label, number })),
      recordID: c.id,
    }));
  },
};
import {
  disablePersonsImporting,
  enablePersonsImporting,
  hideImportPersonsModal,
  importPersons as importPersonsAction,
} from './actions';

const importPersons = (__, closeImportPersonsModal = false, cb = undefined) => async (dispatch) => {
  dispatch(enablePersonsImporting());

  let permissionGranted = true;

  if (Platform.OS === 'android') {
    const permissionRequestResult = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.READ_CONTACTS);

    permissionGranted = permissionRequestResult === 'granted';
  }

  if (permissionGranted) {
    Contacts.getAll()
      .then((contacts) => {
        const personsToImport = [];

        contacts.forEach(({ familyName, givenName, middleName, emailAddresses, phoneNumbers, recordID }) => {
          // ignore company contacts
          if (givenName && givenName.trim() !== '') {
            personsToImport.push({
              givenName,
              middleName,
              familyName,
              emailAddresses,
              phoneNumbers,
              recordID,
            });
          }
        });

        dispatch(importPersonsAction(personsToImport));

        if (closeImportPersonsModal) {
          dispatch(hideImportPersonsModal());
        }

        dispatch(disablePersonsImporting());

        if (cb) cb();
      })
      .catch(() => {
        Alert.alert(
          __('directory-screen.alerts.import-persons.missing-permission.title'),
          __('directory-screen.alerts.import-persons.missing-permission.message')
        );

        dispatch(disablePersonsImporting());

        if (cb) cb();
      });
  } else {
    dispatch(disablePersonsImporting());

    Alert.alert(
      __('directory-screen.alerts.import-persons.missing-permission.title'),
      __('directory-screen.alerts.import-persons.missing-permission.message')
    );

    if (cb) cb();
  }
};

export default importPersons;
