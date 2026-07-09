import type { NavigatorScreenParams } from '@react-navigation/native';

export type AuthStackParamList = {
  Welcome: undefined;
  SignIn: undefined;
  SignUp: undefined;
  ForgotPassword: undefined;
};

export type MainTabParamList = {
  Home: undefined;
  Scan: undefined;
  Search: undefined;
  Lists: undefined;
  Profile: undefined;
};

export type RootStackParamList = {
  Auth: NavigatorScreenParams<AuthStackParamList>;
  MainTabs: NavigatorScreenParams<MainTabParamList>;
  ProductDetail: { productId: string };
  AddProduct: { barcode: string };
};

// Lets useNavigation()/useRoute() infer types without repeating generics
// at every call site.
declare global {
  namespace ReactNavigation {
    // eslint-disable-next-line @typescript-eslint/no-empty-object-type -- React Navigation's documented augmentation pattern requires an empty interface (declaration merging needs an interface, not a type alias).
    interface RootParamList extends RootStackParamList {}
  }
}
