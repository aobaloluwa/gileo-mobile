import { Ionicons } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';
import * as LinkingExpo from 'expo-linking';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

WebBrowser.maybeCompleteAuthSession();

import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { AdminProductsView } from '../../components/admin/AdminProductsView';
import { CustomerMarketplaceSkeleton } from '../../components/customer/CustomerMarketplaceSkeleton';
import { apiRequest } from '../../services/api';
import { AuthUser, getStoredAccessToken, getStoredUser } from '../../services/auth';
import { addNotification } from '../../services/notificationsStorage';
import { getFirstName } from './profile';
import { colors, formatKobo, spacing } from '../../theme/colors';

type Product = {
  id: string;
  title: string;
  category: string;
  price: string;
  priceKobo: number;
  description: string;
  rating: string;
  reviewsCount: number;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  availableColors: { name: string; hex: string }[];
  availableSizes: string[];
  images?: string[];
  stock?: number;
};

type CartItem = {
  id: string;
  productId: string;
  title: string;
  price: string;
  priceKobo: number;
  color: string;
  size: string;
  quantity: number;
  icon: keyof typeof Ionicons.glyphMap;
};

type CustomAlert = {
  visible: boolean;
  title: string;
  message: string;
  icon: keyof typeof Ionicons.glyphMap;
  iconColor: string;
  primaryBtnText: string;
  onPrimaryPress: () => void;
  secondaryBtnText?: string;
  onSecondaryPress?: () => void;
};

const initialProducts: Product[] = [
  {
    id: '9b1deb4d-3b7d-4149-9cd1-e633d3170001',
    title: 'Gileo Dri-FIT Premium Scrubs Set',
    category: 'Gileo Scrubs',
    price: '₦28,500',
    priceKobo: 2850000,
    description:
      'Engineered with fluid-resistant, 4-way stretch fabric designed to help healthcare professionals stay comfortable during demanding shifts.',
    rating: '4.9',
    reviewsCount: 38,
    icon: 'shirt-outline',
    color: '#F10505',
    availableColors: [
      { name: 'Gileo Red', hex: '#F10505' },
      { name: 'Navy Blue', hex: '#1E3A8A' },
      { name: 'Olive Green', hex: '#365314' },
      { name: 'Midnight Black', hex: '#111111' },
    ],
    availableSizes: ['S', 'M', 'L', 'XL', 'XXL'],
  },
  {
    id: '9b1deb4d-3b7d-4149-9cd1-e633d3170002',
    title: 'Clinical Dual-Head Stethoscope',
    category: 'Equipment',
    price: '₦35,000',
    priceKobo: 3500000,
    description:
      'Precision acoustic sensitivity for cardiac and pulmonary assessment with soft-sealing eartips.',
    rating: '4.8',
    reviewsCount: 24,
    icon: 'fitness-outline',
    color: '#059669',
    availableColors: [
      { name: 'Classic Black', hex: '#111111' },
      { name: 'Gileo Red', hex: '#F10505' },
    ],
    availableSizes: ['Standard'],
  },
  {
    id: '9b1deb4d-3b7d-4149-9cd1-e633d3170003',
    title: 'Digital Automatic BP Monitor',
    category: 'Accessories',
    price: '₦22,000',
    priceKobo: 2200000,
    description:
      'Clinical-grade digital blood pressure monitor with automatic pulse readout and memory logs.',
    rating: '4.7',
    reviewsCount: 19,
    icon: 'pulse-outline',
    color: '#4F46E5',
    availableColors: [{ name: 'White/Gray', hex: '#E2E8F0' }],
    availableSizes: ['Universal Cuff'],
  },
  {
    id: '9b1deb4d-3b7d-4149-9cd1-e633d3170004',
    title: 'Nurse Organizer Carry Backpack',
    category: 'Accessories',
    price: '₦18,000',
    priceKobo: 1800000,
    description:
      'Waterproof multi-compartment organizer backpack designed for clinical equipment, devices, and personal essentials.',
    rating: '4.9',
    reviewsCount: 42,
    icon: 'bag-handle-outline',
    color: '#B45309',
    availableColors: [
      { name: 'Dark Navy', hex: '#1E293B' },
      { name: 'Gileo Red', hex: '#F10505' },
    ],
    availableSizes: ['One Size'],
  },
];

const CART_STORAGE_KEY = '@gileo/persistent_user_cart';

function extractProductMedia(p: any) {
  let urls: string[] = [];
  let colors: { name: string; hex: string }[] = [];
  let sizes: string[] = [];

  if (Array.isArray(p.colors) && p.colors.length > 0) {
    colors = p.colors;
  }
  if (Array.isArray(p.sizes) && p.sizes.length > 0) {
    sizes = p.sizes;
  }

  if (Array.isArray(p.images)) {
    urls = p.images.filter((img: any) => typeof img === 'string' && img.trim().length > 0);
  } else if (p.images && typeof p.images === 'object') {
    const obj = p.images as any;
    if (Array.isArray(obj.urls)) {
      urls = obj.urls.filter((img: any) => typeof img === 'string' && img.trim().length > 0);
    }
    if (colors.length === 0 && Array.isArray(obj.colors)) colors = obj.colors;
    if (sizes.length === 0 && Array.isArray(obj.sizes)) sizes = obj.sizes;
  } else if (typeof p.images === 'string' && p.images.trim().length > 0) {
    try {
      const parsed = JSON.parse(p.images);
      if (Array.isArray(parsed)) {
        urls = parsed.filter((img: any) => typeof img === 'string' && img.trim().length > 0);
      } else if (parsed && typeof parsed === 'object') {
        if (Array.isArray(parsed.urls)) urls = parsed.urls;
        if (colors.length === 0 && Array.isArray(parsed.colors)) colors = parsed.colors;
        if (sizes.length === 0 && Array.isArray(parsed.sizes)) sizes = parsed.sizes;
      }
    } catch {
      if (p.images.startsWith('http') || p.images.startsWith('data:image/')) {
        urls = [p.images];
      }
    }
  }

  return { urls, colors, sizes };
}

function extractProductCategory(p: any): string {
  if (p.category) {
    if (typeof p.category === 'string' && p.category.trim().length > 0) {
      return p.category.trim();
    }
    if (typeof p.category === 'object' && typeof p.category.name === 'string' && p.category.name.trim().length > 0) {
      return p.category.name.trim();
    }
  }
  if (typeof p.categoryName === 'string' && p.categoryName.trim().length > 0) {
    return p.categoryName.trim();
  }
  if (p.images && typeof p.images === 'object' && typeof p.images.category === 'string' && p.images.category.trim().length > 0) {
    return p.images.category.trim();
  }
  if (typeof p.images === 'string') {
    try {
      const parsed = JSON.parse(p.images);
      if (parsed && typeof parsed === 'object' && typeof parsed.category === 'string' && parsed.category.trim().length > 0) {
        return parsed.category.trim();
      }
    } catch {}
  }
  if (p.description && typeof p.description === 'string') {
    const match = p.description.match(/\[Category:\s*([^\]]+)\]/i);
    if (match && match[1] && match[1].trim().length > 0) {
      return match[1].trim();
    }
  }
  return 'Gileo Products';
}

function cleanProductDescription(desc?: string): string {
  if (!desc) return '';
  return desc.replace(/\[Category:\s*[^\]]+\]\s*/gi, '').trim();
}

export default function MarketplaceScreen() {
  const insets = useSafeAreaInsets();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [productsList, setProductsList] = useState<Product[]>([]);

  // Dynamically compute unique categories from live products
  const categories = useMemo(() => {
    const cats = new Set<string>();
    cats.add('All');
    productsList.forEach((p) => {
      if (p.category && p.category.trim().length > 0) {
        cats.add(p.category.trim());
      }
    });
    return Array.from(cats);
  }, [productsList]);

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [favorites, setFavorites] = useState<Record<string, boolean>>({});

  // Product Selection Details State
  const [selectedColor, setSelectedColor] = useState<string>('');
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [itemQuantity, setItemQuantity] = useState(1);

  // Cart & Checkout State
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartLoaded, setIsCartLoaded] = useState(false);
  const [showCartModal, setShowCartModal] = useState(false);
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);

  // Order & Paystack Payment State
  const [orderConfirmed, setOrderConfirmed] = useState(false);
  const [orderRef, setOrderRef] = useState('');
  const [paystackUrl, setPaystackUrl] = useState<string | null>(null);

  // Verification & Order Success State
  const [isVerifyingPayment, setIsVerifyingPayment] = useState(false);
  const [showOrderSuccessModal, setShowOrderSuccessModal] = useState(false);
  const [confirmedOrderRef, setConfirmedOrderRef] = useState('');
  const [confirmedOrderTotal, setConfirmedOrderTotal] = useState('');

  // Shipping Form State
  const [shippingName, setShippingName] = useState('');
  const [shippingPhone, setShippingPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);

  // Page Entrance Animations
  const pageFadeAnim = useRef(new Animated.Value(0)).current;
  const pageSlideAnim = useRef(new Animated.Value(18)).current;
  const scrollViewRef = useRef<any>(null);
  const handleExploreCatalog = () => {
    scrollViewRef.current?.scrollTo({
      y: 290,
      animated: true,
    });
  };

  // Modal Animation Scale & Translate
  const modalScale = useRef(new Animated.Value(0.92)).current;
  const modalOpacity = useRef(new Animated.Value(0)).current;

  const triggerToast = (_msg?: string) => {};

  // Custom Modern Alert Dialog State
  const [customAlert, setCustomAlert] = useState<CustomAlert>({
    visible: false,
    title: '',
    message: '',
    icon: 'checkmark-circle-outline',
    iconColor: '#10B981',
    primaryBtnText: 'OK',
    onPrimaryPress: () => {},
  });

  const [isLoading, setIsLoading] = useState(true);

  // 1. Persistent Cart Loading & User Load & Entrance Animation on Mount
  useEffect(() => {
    Animated.parallel([
      Animated.timing(pageFadeAnim, {
        toValue: 1,
        duration: 380,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(pageSlideAnim, {
        toValue: 0,
        duration: 420,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();

    async function initMarketplace() {
      setIsLoading(true);
      const u = await getStoredUser();
      setUser(u);

      try {
        const stored = await AsyncStorage.getItem(CART_STORAGE_KEY);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) {
            setCart(parsed);
          }
        }
        await fetchProducts();
      } catch {
      } finally {
        setIsCartLoaded(true);
        setIsLoading(false);
      }
    }
    void initMarketplace();
  }, [pageFadeAnim, pageSlideAnim]);

  const params = useLocalSearchParams<{ productId?: string }>();
  const handledProductParamRef = useRef<string | null>(null);

  useEffect(() => {
    if (params.productId && productsList.length > 0 && handledProductParamRef.current !== params.productId) {
      const target = productsList.find((p) => p.id === params.productId);
      if (target) {
        handledProductParamRef.current = params.productId;
        openProductDetail(target);
        (router.setParams as any)({ productId: undefined });
      }
    }
  }, [params.productId, productsList]);
  useEffect(() => {
    if (!isCartLoaded) return;
    async function saveCart() {
      try {
        await AsyncStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
      } catch {}
    }
    void saveCart();
  }, [cart, isCartLoaded]);

  const [refreshing, setRefreshing] = useState(false);

  const fetchProducts = async () => {
    try {
      const fetched = await apiRequest<any[]>('/shop/products');
      if (Array.isArray(fetched) && fetched.length > 0) {
        const mapped: Product[] = fetched.map((p) => {
          const { urls, colors, sizes } = extractProductMedia(p);
          const category = extractProductCategory(p);
          return {
            id: p.id,
            title: p.title,
            category,
            price: formatKobo(p.priceKobo),
            priceKobo: p.priceKobo,
            description: cleanProductDescription(p.description) || 'Premium Gileo medical supplies.',
            rating: '4.9',
            reviewsCount: 15,
            icon: 'bag-handle-outline',
            color: '#F10505',
            availableColors: colors.length > 0 ? colors : [
              { name: 'Gileo Red', hex: '#F10505' },
              { name: 'Navy Blue', hex: '#1E3A8A' },
            ],
            availableSizes: sizes.length > 0 ? sizes : ['S', 'M', 'L', 'XL'],
            images: urls,
            stock: p.stock ?? 10,
          };
        });
        setProductsList(mapped);
      }
    } catch {}
  };

  useEffect(() => {
    void fetchProducts();
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      const u = await getStoredUser();
      setUser(u);
      await fetchProducts();
    } catch {
    } finally {
      setRefreshing(false);
    }
  };

  // Detail Modal Entrance Animation
  useEffect(() => {
    if (selectedProduct) {
      modalScale.setValue(0.92);
      modalOpacity.setValue(0);
      Animated.parallel([
        Animated.spring(modalScale, {
          toValue: 1,
          friction: 8,
          tension: 45,
          useNativeDriver: true,
        }),
        Animated.timing(modalOpacity, {
          toValue: 1,
          duration: 250,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [selectedProduct, modalScale, modalOpacity]);



  const toggleFavorite = (productId: string) => {
    setFavorites((prev) => ({ ...prev, [productId]: !prev[productId] }));
  };

  const openProductDetail = (product: Product) => {
    setSelectedProduct(product);
    setSelectedImageIndex(0);
    setSelectedColor(product.availableColors[0]?.name || '');
    setSelectedSize(product.availableSizes[0] || '');
    setItemQuantity(1);
  };

  const closeProductDetail = () => {
    Animated.parallel([
      Animated.timing(modalScale, {
        toValue: 0.92,
        duration: 180,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(modalOpacity, {
        toValue: 0,
        duration: 180,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }),
    ]).start(() => {
      setSelectedProduct(null);
    });
  };

  const showAlertModal = (config: Omit<CustomAlert, 'visible'>) => {
    setCustomAlert({ ...config, visible: true });
  };

  const hideAlertModal = () => {
    setCustomAlert((prev) => ({ ...prev, visible: false }));
  };

  const addToCart = (product: Product, quantity = 1) => {
    const color = selectedColor || product.availableColors[0]?.name || 'Default';
    const size = selectedSize || product.availableSizes[0] || 'Standard';
    const cartItemId = `${product.id}-${color}-${size}`;

    setCart((prev) => {
      const existing = prev.find((item) => item.id === cartItemId);
      if (existing) {
        return prev.map((item) =>
          item.id === cartItemId
            ? { ...item, quantity: item.quantity + quantity }
            : item,
        );
      }
      return [
        ...prev,
        {
          id: cartItemId,
          productId: product.id,
          title: product.title,
          price: product.price,
          priceKobo: product.priceKobo,
          color,
          size,
          quantity,
          icon: product.icon,
        },
      ];
    });

    closeProductDetail();
    triggerToast(`${product.title} added to cart!`);
  };

  const updateCartQuantity = (cartItemId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.id === cartItemId) {
            const newQty = item.quantity + delta;
            return newQty > 0 ? { ...item, quantity: newQty } : null;
          }
          return item;
        })
        .filter(Boolean) as CartItem[],
    );
  };

  const cartTotalKobo = cart.reduce((sum, item) => sum + item.priceKobo * item.quantity, 0);
  const cartTotalFormatted = formatKobo(cartTotalKobo);
  const totalCartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const verifyPaymentWithBackend = async (ref: string, totalAmountFormatted?: string) => {
    if (!ref) return;
    setIsVerifyingPayment(true);
    try {
      const res = await apiRequest<any>(`/payments/verify/${encodeURIComponent(ref)}`, {
        method: 'POST',
      });

      if (res?.status === 'success' || res?.status === 'VERIFIED') {
        setCart([]);
        void AsyncStorage.setItem(CART_STORAGE_KEY, JSON.stringify([]));
        setConfirmedOrderRef(ref);
        if (totalAmountFormatted) {
          setConfirmedOrderTotal(totalAmountFormatted);
        }
        setShowOrderSuccessModal(true);

        const currentU = user || (await getStoredUser());
        void addNotification(currentU?.id || 'guest', {
          title: 'Payment Successful',
          body: `Order ${ref} has been verified and paid successfully!`,
          icon: 'bag-check',
          iconBg: '#ECFDF5',
          iconColor: '#10B981',
        });
      } else {
        showAlertModal({
          title: 'Payment Unconfirmed',
          message:
            'Your payment could not be confirmed immediately by Paystack. If you were charged, please check your profile orders shortly.',
          icon: 'alert-circle-outline',
          iconColor: '#F59E0B',
          primaryBtnText: 'OK',
          onPrimaryPress: hideAlertModal,
        });
      }
    } catch (error) {
      showAlertModal({
        title: 'Payment Verification Error',
        message:
          error instanceof Error
            ? error.message
            : 'Could not verify payment with the server.',
        icon: 'alert-circle-outline',
        iconColor: '#EF4444',
        primaryBtnText: 'OK',
        onPrimaryPress: hideAlertModal,
      });
    } finally {
      setIsVerifyingPayment(false);
    }
  };

  useEffect(() => {
    void LinkingExpo.getInitialURL().then((url) => {
      if (url && url.includes('payment-callback')) {
        try {
          WebBrowser.dismissBrowser().catch(() => {});
          WebBrowser.dismissAuthSession();
        } catch (_) {}
        const parsed = LinkingExpo.parse(url);
        const ref = parsed.queryParams?.reference || parsed.queryParams?.trxref;
        if (ref) {
          void verifyPaymentWithBackend(String(ref));
        }
      }
    });

    const handleDeepLink = (event: { url: string }) => {
      if (event.url && event.url.includes('payment-callback')) {
        try {
          WebBrowser.dismissBrowser().catch(() => {});
          WebBrowser.dismissAuthSession();
        } catch (_) {}
        const parsed = LinkingExpo.parse(event.url);
        const ref = parsed.queryParams?.reference || parsed.queryParams?.trxref;
        if (ref) {
          void verifyPaymentWithBackend(String(ref));
        }
      }
    };

    const subscription = Linking.addEventListener('url', handleDeepLink);
    return () => {
      subscription.remove();
    };
  }, []);

  const handleCheckoutSubmit = async () => {
    setCheckoutError(null);
    const name = (shippingName || '').trim();
    const phone = (shippingPhone || '').trim();
    const address = (shippingAddress || '').trim();

    if (!name || !phone || !address) {
      setCheckoutError('Please fill in your name, phone number, and delivery address to proceed.');
      return;
    }

    const token = await getStoredAccessToken();
    if (!token) {
      showAlertModal({
        title: 'Sign In Required',
        message: 'Please sign in to your Gileo account to complete your Paystack checkout.',
        icon: 'lock-closed-outline',
        iconColor: '#F10505',
        primaryBtnText: 'Sign In',
        onPrimaryPress: () => {
          hideAlertModal();
          setShowCheckoutModal(false);
          router.push('/login');
        },
        secondaryBtnText: 'Cancel',
        onSecondaryPress: hideAlertModal,
      });
      return;
    }

    setIsSubmittingOrder(true);
    const totalFormatted = cartTotalFormatted;

    try {
      const order = await apiRequest<any>('/shop/orders', {
        method: 'POST',
        body: JSON.stringify({
          items: cart.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
          })),
          shippingAddress: {
            name: shippingName,
            phone: shippingPhone,
            address: shippingAddress,
          },
        }),
      });

      if (!order?.id) {
        throw new Error('Could not create your order on the server.');
      }

      const paymentRes = await apiRequest<any>('/payments/initialize', {
        method: 'POST',
        body: JSON.stringify({
          purchaseType: 'SHOP_ORDER',
          targetId: order.id,
        }),
      });

      if (!paymentRes?.authorizationUrl) {
        throw new Error('Paystack initialization failed. Please check your backend setup.');
      }

      const authUrl = paymentRes.authorizationUrl;
      const ref = paymentRes.reference || order.reference || 'GILEO-ORDER';
      setShowCheckoutModal(false);

      const redirectUrl = LinkingExpo.createURL('payment-callback');
      const browserResult = await WebBrowser.openAuthSessionAsync(authUrl, redirectUrl).catch(
        async () => {
          await Linking.openURL(authUrl);
          return null;
        },
      );

      try {
        await WebBrowser.dismissBrowser();
        await WebBrowser.dismissAuthSession();
      } catch (_) {}

      let returnedRef = ref;
      if (browserResult && browserResult.type === 'success' && browserResult.url) {
        const parsed = LinkingExpo.parse(browserResult.url);
        if (parsed.queryParams?.reference || parsed.queryParams?.trxref) {
          returnedRef = String(parsed.queryParams.reference || parsed.queryParams.trxref);
        }
      }

      // Cross-check payment with the backend
      await verifyPaymentWithBackend(returnedRef, totalFormatted);
    } catch (error) {
      showAlertModal({
        title: 'Checkout Error',
        message:
          error instanceof Error
            ? error.message
            : 'We could not complete your Paystack checkout. Please try again.',
        icon: 'card-outline',
        iconColor: '#EF4444',
        primaryBtnText: 'Try Again',
        onPrimaryPress: hideAlertModal,
      });
    } finally {
      setIsSubmittingOrder(false);
    }
  };

  const filteredProducts = productsList.filter((p) => {
    const matchesCategory =
      selectedCategory === 'All' || p.category.toLowerCase() === selectedCategory.toLowerCase();
    const matchesSearch =
      searchQuery === '' || p.title.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const firstName = getFirstName(user);

  const handleCallSupport = () => {
    void Linking.openURL('tel:+2348165335594');
  };

  if (user?.role === 'ADMIN') {
    return <AdminProductsView />;
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <ScrollView
        ref={scrollViewRef}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#F10505"
            colors={['#F10505']}
          />
        }
      >
        {isLoading || !isCartLoaded ? (
          <CustomerMarketplaceSkeleton />
        ) : (
          <Animated.View
            style={{
              gap: 16,
              opacity: pageFadeAnim,
              transform: [{ translateY: pageSlideAnim }],
            }}
          >
          {/* Header: Avatar + Hello, Name + Subtitle + Cart button */}
          <View style={styles.headerRow}>
            <View style={styles.headerLeftContainer}>
              <View style={styles.headerAvatarCircle}>
                <Text style={styles.headerAvatarInitial}>
                  {firstName.charAt(0).toUpperCase()}
                </Text>
              </View>
              <View style={styles.headerTextGroup}>
                <Text style={styles.headerHelloText} numberOfLines={1}>Hello, {firstName}</Text>
                <Text style={styles.headerSubText} numberOfLines={1}>
                  What product do you need today?
                </Text>
              </View>
            </View>

            <View style={styles.headerRightActions}>
              <Pressable
                accessibilityRole="button"
                onPress={() => setShowCartModal(true)}
                style={({ pressed }) => [styles.headerIconButton, pressed && styles.pressed]}
              >
                <Ionicons name="bag-handle-outline" size={20} color="#0F172A" />
                {totalCartCount > 0 && (
                  <View style={styles.cartBadgeCountBox}>
                    <Text style={styles.cartBadgeCountText}>
                      {totalCartCount > 99 ? '99+' : totalCartCount}
                    </Text>
                  </View>
                )}
              </Pressable>
            </View>
          </View>

          {/* Global Search Bar Card (Top) */}
          <View style={styles.searchCardWrapper}>
            <Ionicons name="search-outline" size={18} color="#64748B" />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search Gileo products, medical supplies..."
              placeholderTextColor="#94A3B8"
              style={styles.searchInputField}
            />
            {searchQuery.length > 0 && (
              <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
                <Ionicons name="close-circle" size={18} color="#64748B" />
              </Pressable>
            )}
          </View>

          {/* Category Filter Pills */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoriesRow}
          >
            {categories.map((cat) => {
              const isActive = selectedCategory === cat;
              return (
                <Pressable
                  key={cat}
                  onPress={() => setSelectedCategory(cat)}
                  style={[styles.categoryPill, isActive && styles.categoryPillActive]}
                >
                  <Text style={[styles.categoryText, isActive && styles.categoryTextActive]}>
                    {cat}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Futuristic Mature GILEO Marketplace Promo Banner */}
          <View style={styles.promoBannerCard}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={styles.promoBadgeText}>EXPRESS DISPATCH • 24/7</Text>
              <Text style={styles.promoTitleText}>Advanced Medical & Clinical Supplies</Text>
              <Text style={styles.promoSubText}>Direct hospital-grade delivery for clinics, care homes & professionals.</Text>
              <Pressable
                style={styles.promoExploreBtn}
                onPress={handleExploreCatalog}
              >
                <Text style={styles.promoExploreBtnText}>Explore Catalog</Text>
              </Pressable>
            </View>
            <View style={styles.promoIllustrationBox}>
              <Ionicons name="shield-checkmark" size={30} color={colors.primary} />
            </View>
          </View>

          {/* Section Header */}
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>We have all your needs</Text>
            <Pressable onPress={() => setSelectedCategory('All')}>
              <Text style={styles.seeAllText}>See all</Text>
            </Pressable>
          </View>

          {/* Product Catalog Grid (2 per row non-sliding) */}
          {filteredProducts.length === 0 ? (
            <View style={styles.noResultContainer}>
              <View style={styles.noResultIconBox}>
                <Ionicons name="search-outline" size={40} color="#94A3B8" />
              </View>
              <Text style={styles.noResultTitle}>No results found</Text>
              <Text style={styles.noResultSub}>
                We couldn't find any items matching "{searchQuery}".
              </Text>
              <Pressable
                style={styles.clearSearchBtn}
                onPress={() => {
                  setSearchQuery('');
                  setSelectedCategory('All');
                }}
              >
                <Text style={styles.clearSearchBtnText}>Clear Search</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.marketplaceGridRow}>
              {filteredProducts.map((product) => {
                const isFav = Boolean(favorites[product.id]);
                return (
                  <Pressable
                    key={product.id}
                    accessibilityRole="button"
                    onPress={() => openProductDetail(product)}
                    style={({ pressed }) => [styles.nikeStyleCard, pressed && styles.pressed]}
                  >
                    <View style={styles.nikeImageContainer}>
                      {product.images && product.images.length > 0 ? (
                        <Image source={{ uri: product.images[0] }} style={styles.nikeCoverImage} resizeMode="cover" />
                      ) : (
                        <View style={styles.nikeIconBox}>
                          <Ionicons name={product.icon} size={48} color="#0F172A" />
                        </View>
                      )}

                      {(product.stock ?? 10) <= 0 && (
                        <View style={styles.outOfStockBadge}>
                          <Text style={styles.outOfStockBadgeText}>SOLD OUT</Text>
                        </View>
                      )}

                      <View style={styles.nikeTopLeftBadge}>
                        <Text style={styles.nikeTopLeftBadgeText}>Best Seller</Text>
                      </View>

                      <Pressable
                        onPress={(e) => {
                          e.stopPropagation();
                          toggleFavorite(product.id);
                        }}
                        hitSlop={8}
                        style={styles.nikeTopRightIconBtn}
                      >
                        <Ionicons
                          name={isFav ? 'heart' : 'heart-outline'}
                          size={16}
                          color={isFav ? '#EF4444' : '#0F172A'}
                        />
                      </Pressable>

                      <View style={styles.nikeImageDotsRow}>
                        <View style={[styles.nikeDot, styles.nikeDotActive]} />
                        <View style={styles.nikeDot} />
                        <View style={styles.nikeDot} />
                      </View>
                    </View>

                    <View style={styles.nikeCardBody}>
                      <Text style={styles.nikeProductTitle} numberOfLines={1}>{product.title}</Text>
                      <Text style={styles.nikeProductSub} numberOfLines={1}>{product.category || 'Clinical Grade'}</Text>
                      <Text style={styles.nikeProductDesc} numberOfLines={2}>
                        {product.description || 'Professional hospital-grade medical supply & equipment.'}
                      </Text>

                      <View style={styles.nikeCardFooter}>
                        <View style={styles.nikePricePill}>
                          <Text style={styles.nikePriceText}>{product.price}</Text>
                        </View>

                        <Pressable
                          style={styles.nikeBuyNowBtn}
                          onPress={(e) => {
                            e.stopPropagation();
                            openProductDetail(product);
                          }}
                        >
                          <Text style={styles.nikeBuyNowText}>Buy Now</Text>
                          <Ionicons name="arrow-forward" size={14} color="#FFFFFF" />
                        </Pressable>
                      </View>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}
        </Animated.View>
        )}
      </ScrollView>

          {/* Animated Product Detail Modal */}
          <Modal
            visible={Boolean(selectedProduct)}
            animationType="fade"
            transparent
            onRequestClose={closeProductDetail}
          >
            {selectedProduct && (
              <View style={[styles.detailOverlay, { paddingTop: Math.max(insets.top, 12), paddingBottom: Math.max(insets.bottom, 12) }]}>
                <Animated.View
                  style={[
                    styles.detailModalSheet,
                    {
                      opacity: modalOpacity,
                      transform: [{ scale: modalScale }],
                    },
                  ]}
                >
                  <SafeAreaView style={{ flex: 1 }}>
                    <View style={[styles.detailHeader, { paddingTop: Math.max(insets.top, 12) }]}>
                      <Pressable onPress={closeProductDetail} style={styles.circleBtn}>
                        <Ionicons name="arrow-back" size={20} color="#0F172A" />
                      </Pressable>

                      <Pressable
                        onPress={() => toggleFavorite(selectedProduct.id)}
                        style={styles.circleBtn}
                      >
                        <Ionicons
                          name={favorites[selectedProduct.id] ? 'heart' : 'heart-outline'}
                          size={20}
                          color={favorites[selectedProduct.id] ? '#EF4444' : '#0F172A'}
                        />
                      </Pressable>
                    </View>

                    <ScrollView contentContainerStyle={styles.detailScrollContent}>
                      {/* Full-Width Image Showcase Box */}
                      <View style={styles.showcaseBoxFull}>
                        {selectedProduct.images && selectedProduct.images.length > 0 ? (
                          <View style={styles.showcaseGalleryContainer}>
                            <Image
                              source={{
                                uri:
                                  selectedProduct.images[
                                    Math.min(selectedImageIndex, selectedProduct.images.length - 1)
                                  ] || selectedProduct.images[0],
                              }}
                              style={styles.detailCoverImageFull}
                              resizeMode="cover"
                            />

                            {/* Floating Image Count Badge */}
                            {selectedProduct.images.length > 1 && (
                              <View style={styles.imageCounterBadge}>
                                <Ionicons name="images-outline" size={12} color="#FFFFFF" />
                                <Text style={styles.imageCounterText}>
                                  {selectedImageIndex + 1} / {selectedProduct.images.length}
                                </Text>
                              </View>
                            )}

                            {/* Floating Next / Previous Navigation Arrows */}
                            {selectedProduct.images.length > 1 && (
                              <>
                                {selectedImageIndex > 0 && (
                                  <Pressable
                                    style={[styles.galleryNavBtn, styles.galleryNavBtnLeft]}
                                    onPress={() => setSelectedImageIndex((prev) => Math.max(0, prev - 1))}
                                    hitSlop={8}
                                  >
                                    <Ionicons name="chevron-back" size={20} color="#0F172A" />
                                  </Pressable>
                                )}

                                {selectedImageIndex < selectedProduct.images.length - 1 && (
                                  <Pressable
                                    style={[styles.galleryNavBtn, styles.galleryNavBtnRight]}
                                    onPress={() =>
                                      setSelectedImageIndex((prev) =>
                                        Math.min(selectedProduct.images.length - 1, prev + 1),
                                      )
                                    }
                                    hitSlop={8}
                                  >
                                    <Ionicons name="chevron-forward" size={20} color="#0F172A" />
                                  </Pressable>
                                )}
                              </>
                            )}
                          </View>
                        ) : (
                          <Ionicons name={selectedProduct.icon} size={110} color={selectedProduct.color} />
                        )}
                      </View>

                      {/* Multi-Image Angle Thumbnail Strip */}
                      {selectedProduct.images && selectedProduct.images.length > 1 && (
                        <View style={styles.thumbnailsSection}>
                          <Text style={styles.thumbnailsHeaderTitle}>
                            Product Views ({selectedProduct.images.length}):
                          </Text>
                          <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={styles.thumbnailListContainerRow}
                          >
                            {selectedProduct.images.map((imgUrl, idx) => {
                              const isSelected = selectedImageIndex === idx;
                              return (
                                <Pressable
                                  key={idx}
                                  onPress={() => setSelectedImageIndex(idx)}
                                  style={[
                                    styles.thumbnailCard,
                                    isSelected && styles.thumbnailCardSelected,
                                  ]}
                                >
                                  <Image
                                    source={{ uri: imgUrl }}
                                    style={styles.thumbnailCardImg}
                                    resizeMode="cover"
                                  />
                                  {isSelected && (
                                    <View style={styles.thumbnailActiveCheck}>
                                      <Ionicons name="checkmark" size={10} color="#FFFFFF" />
                                    </View>
                                  )}
                                </Pressable>
                              );
                            })}
                          </ScrollView>
                        </View>
                      )}

                      <View style={styles.detailTitleRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.detailTitle}>{selectedProduct.title}</Text>
                          <View style={styles.detailRatingRow}>
                            <Ionicons name="star" size={16} color="#F59E0B" />
                            <Text style={styles.detailRatingText}>
                              {selectedProduct.rating} ({selectedProduct.reviewsCount} Reviews)
                            </Text>
                          </View>
                        </View>

                        <Text style={styles.detailPrice}>{selectedProduct.price}</Text>
                      </View>

                      <View style={styles.sectionGroup}>
                        <Text style={styles.sectionHeaderTitle}>Details</Text>
                        <Text style={styles.detailDescriptionText}>
                          {selectedProduct.description}
                        </Text>
                      </View>

                      {/* Color Swatches */}
                      <View style={styles.sectionGroup}>
                        <Text style={styles.sectionHeaderTitle}>Color:</Text>
                        <View style={styles.colorsRow}>
                          {selectedProduct.availableColors.map((c) => {
                            const isSelected = selectedColor === c.name;
                            return (
                              <Pressable
                                key={c.name}
                                onPress={() => setSelectedColor(c.name)}
                                style={[
                                  styles.colorSwatch,
                                  { backgroundColor: c.hex },
                                  isSelected && styles.colorSwatchSelected,
                                ]}
                              >
                                {isSelected && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
                              </Pressable>
                            );
                          })}
                        </View>
                      </View>

                      {/* Size Chips */}
                      <View style={styles.sectionGroup}>
                        <Text style={styles.sectionHeaderTitle}>Size:</Text>
                        <View style={styles.sizesRow}>
                          {selectedProduct.availableSizes.map((size) => {
                            const isSelected = selectedSize === size;
                            return (
                              <Pressable
                                key={size}
                                onPress={() => setSelectedSize(size)}
                                style={[styles.sizeChip, isSelected && styles.sizeChipSelected]}
                              >
                                <Text style={[styles.sizeText, isSelected && styles.sizeTextSelected]}>
                                  {size}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      </View>

                      {/* Stepper */}
                      <View style={styles.sectionGroup}>
                        <Text style={styles.sectionHeaderTitle}>Quantity:</Text>
                        <View style={styles.stepperRow}>
                          <Pressable
                            onPress={() => setItemQuantity((q) => Math.max(1, q - 1))}
                            style={styles.stepperBtn}
                          >
                            <Ionicons name="remove" size={18} color="#0F172A" />
                          </Pressable>
                          <Text style={styles.stepperValue}>{itemQuantity}</Text>
                          <Pressable
                            onPress={() => setItemQuantity((q) => q + 1)}
                            style={styles.stepperBtn}
                          >
                            <Ionicons name="add" size={18} color="#0F172A" />
                          </Pressable>
                        </View>
                      </View>
                    </ScrollView>

                    <View style={[styles.detailFooter, { paddingBottom: Math.max(insets.bottom, 16) }]}>
                      <Pressable
                        style={styles.addCartBtn}
                        onPress={() => addToCart(selectedProduct, itemQuantity)}
                      >
                        <Text style={styles.addCartBtnText}>Add to Cart</Text>
                      </Pressable>

                      <Pressable
                        style={styles.buyNowBtn}
                        onPress={() => {
                          addToCart(selectedProduct, itemQuantity);
                          closeProductDetail();
                          setShowCartModal(false);
                          setShowCheckoutModal(true);
                          setOrderConfirmed(false);
                        }}
                      >
                        <Text style={styles.buyNowBtnText}>Buy Now</Text>
                      </Pressable>
                    </View>
                  </SafeAreaView>
                </Animated.View>
              </View>
            )}
          </Modal>

          {/* Cart Modal */}
          <Modal
            visible={showCartModal}
            animationType="slide"
            onRequestClose={() => setShowCartModal(false)}
          >
            <SafeAreaView style={styles.modalSafeArea}>
              <View style={[styles.detailHeader, { paddingTop: 6 }]}>
                <Pressable onPress={() => setShowCartModal(false)} style={styles.circleBtn}>
                  <Ionicons name="close" size={20} color="#0F172A" />
                </Pressable>
                <Text style={styles.cartHeaderTitle}>Your Cart ({totalCartCount})</Text>
                <View style={{ width: 40 }} />
              </View>

              {cart.length === 0 ? (
                <View style={styles.emptyCartContainer}>
                  <Ionicons name="bag-handle-outline" size={64} color="#CBD5E1" />
                  <Text style={styles.emptyCartTitle}>Your cart is empty</Text>
                  <Text style={styles.emptyCartSub}>Add medical supplies to your cart.</Text>
                </View>
              ) : (
                <>
                  <ScrollView contentContainerStyle={styles.cartListContent}>
                    {cart.map((item) => (
                      <View key={item.id} style={styles.cartItemCard}>
                        <View style={styles.cartIconBox}>
                          <Ionicons name={item.icon} size={28} color="#F10505" />
                        </View>

                        <View style={{ flex: 1, gap: 4 }}>
                          <Text style={styles.cartItemTitle}>{item.title}</Text>
                          <Text style={styles.cartItemMeta}>Size: {item.size} • Color: {item.color}</Text>
                          <Text style={styles.cartItemPrice}>{item.price}</Text>
                        </View>

                        <View style={styles.stepperRowSmall}>
                          <Pressable onPress={() => updateCartQuantity(item.id, -1)} style={styles.stepperBtnSmall}>
                            <Ionicons name="remove" size={14} color="#0F172A" />
                          </Pressable>
                          <Text style={styles.stepperValueSmall}>{item.quantity}</Text>
                          <Pressable onPress={() => updateCartQuantity(item.id, 1)} style={styles.stepperBtnSmall}>
                            <Ionicons name="add" size={14} color="#0F172A" />
                          </Pressable>
                        </View>
                      </View>
                    ))}
                  </ScrollView>

                  <View style={[styles.cartFooter, { paddingBottom: Math.max(insets.bottom, 16) }]}>
                    <View style={styles.totalRow}>
                      <Text style={styles.totalLabel}>Subtotal</Text>
                      <Text style={styles.totalValue}>{cartTotalFormatted}</Text>
                    </View>

                    <Pressable
                      style={styles.checkoutBtn}
                      onPress={() => {
                        setShowCartModal(false);
                        setShowCheckoutModal(true);
                        setOrderConfirmed(false);
                      }}
                    >
                      <Text style={styles.checkoutBtnText}>Proceed to Checkout</Text>
                    </Pressable>
                  </View>
                </>
              )}
            </SafeAreaView>
          </Modal>

          {/* Checkout Modal */}
          <Modal
            visible={showCheckoutModal}
            animationType="slide"
            onRequestClose={() => setShowCheckoutModal(false)}
          >
            <SafeAreaView style={styles.modalSafeArea}>
              <View style={[styles.detailHeader, { paddingTop: 6 }]}>
                <Pressable onPress={() => setShowCheckoutModal(false)} style={styles.circleBtn}>
                  <Ionicons name="close" size={20} color="#0F172A" />
                </Pressable>
                <Text style={styles.cartHeaderTitle}>Secure Checkout</Text>
                <View style={{ width: 40 }} />
              </View>

              <KeyboardAvoidingView
                style={{ flex: 1 }}
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                keyboardVerticalOffset={Platform.OS === 'ios' ? 20 : 0}
              >
                <ScrollView
                  contentContainerStyle={[styles.checkoutContent, { paddingBottom: Math.max(insets.bottom, 160) }]}
                  showsVerticalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                >
                {checkoutError && (
                  <View style={styles.inlineErrorBox}>
                    <Ionicons name="alert-circle" size={18} color="#EF4444" />
                    <Text style={styles.inlineErrorText}>{checkoutError}</Text>
                    <Pressable onPress={() => setCheckoutError(null)} hitSlop={8}>
                      <Ionicons name="close" size={16} color="#EF4444" />
                    </Pressable>
                  </View>
                )}

                {/* Secure Paystack Notice Card */}
                <View style={styles.paystackNoticeCard}>
                  <View style={styles.paystackBrandBadge}>
                    <Ionicons name="shield-checkmark" size={15} color="#10B981" />
                    <Text style={styles.paystackBrandText}>SECURE CHECKOUT</Text>
                  </View>
                  <Text style={styles.paystackMainHeading}>Paystack Payment Gateway</Text>
                  <Text style={styles.paystackSubDesc}>
                    Encrypted SSL connection. Complete your purchase safely via card, bank transfer, or USSD.
                  </Text>
                </View>

                {/* Order Summary Card */}
                <View style={styles.checkoutSummaryCard}>
                  <Text style={styles.sectionHeaderTitle}>Order Summary</Text>
                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryLabel}>Total Items ({totalCartCount})</Text>
                    <Text style={styles.summaryValue}>{cartTotalFormatted}</Text>
                  </View>
                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryLabel}>Express Delivery</Text>
                    <Text style={styles.summaryValueFree}>FREE</Text>
                  </View>
                  <View style={[styles.summaryRow, styles.summaryTotalRow]}>
                    <Text style={styles.summaryTotalLabel}>Total Amount</Text>
                    <Text style={styles.summaryTotalValue}>{cartTotalFormatted}</Text>
                  </View>
                </View>

                {/* Delivery Details Form Card */}
                <View style={styles.checkoutFormCard}>
                  <Text style={styles.sectionHeaderTitle}>Delivery Details</Text>
                  <View style={{ gap: 12 }}>
                    <View>
                      <Text style={styles.formInputLabel}>Full Name</Text>
                      <TextInput
                        value={shippingName}
                        onChangeText={setShippingName}
                        placeholder="Enter your full name"
                        placeholderTextColor="#94A3B8"
                        style={styles.inputField}
                      />
                    </View>

                    <View>
                      <Text style={styles.formInputLabel}>Phone Number</Text>
                      <TextInput
                        value={shippingPhone}
                        onChangeText={setShippingPhone}
                        placeholder="Enter phone number for dispatch"
                        placeholderTextColor="#94A3B8"
                        keyboardType="phone-pad"
                        style={styles.inputField}
                      />
                    </View>

                    <View>
                      <Text style={styles.formInputLabel}>Delivery Address</Text>
                      <TextInput
                        value={shippingAddress}
                        onChangeText={setShippingAddress}
                        placeholder="Enter house address, street & city"
                        placeholderTextColor="#94A3B8"
                        multiline
                        numberOfLines={3}
                        style={[styles.inputField, { height: 90, paddingTop: 14 }]}
                      />
                    </View>
                  </View>
                </View>

                <Pressable
                  style={[styles.checkoutBtn, isSubmittingOrder && { opacity: 0.8 }]}
                  disabled={isSubmittingOrder}
                  onPress={handleCheckoutSubmit}
                >
                  {isSubmittingOrder ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <ActivityIndicator size="small" color="#FFFFFF" />
                      <Text style={styles.checkoutBtnText}>Initializing Paystack...</Text>
                    </View>
                  ) : (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Ionicons name="lock-closed" size={16} color="#FFFFFF" />
                      <Text style={styles.checkoutBtnText}>Pay {cartTotalFormatted} Securely</Text>
                    </View>
                  )}
                </Pressable>
              </ScrollView>
              </KeyboardAvoidingView>
            </SafeAreaView>
          </Modal>

          {/* Order Success Modal */}
          <Modal
            visible={showOrderSuccessModal}
            transparent
            animationType="fade"
            onRequestClose={() => setShowOrderSuccessModal(false)}
          >
            <View style={[styles.successModalOverlay, { paddingTop: Math.max(insets.top, 24), paddingBottom: Math.max(insets.bottom, 24) }]}>
              <View style={styles.successCard}>
                <View style={styles.successBadgeBox}>
                  <Ionicons name="checkmark-circle" size={64} color="#10B981" />
                </View>

                <Text style={styles.successHeading}>Your order was successful!</Text>
                <Text style={styles.successMessage}>
                  Thank you for your purchase. We have verified your payment with the server and your order is being processed.
                </Text>

                {confirmedOrderRef ? (
                  <View style={styles.orderRefBadge}>
                    <Text style={styles.orderRefLabel}>ORDER REFERENCE</Text>
                    <Text style={styles.orderRefValue}>{confirmedOrderRef}</Text>
                  </View>
                ) : null}

                {confirmedOrderTotal ? (
                  <Text style={styles.orderTotalPaidText}>Total Paid: {confirmedOrderTotal}</Text>
                ) : null}

                <View style={styles.successActionButtons}>
                  <Pressable
                    style={styles.primarySuccessBtn}
                    onPress={() => setShowOrderSuccessModal(false)}
                  >
                    <Text style={styles.primarySuccessBtnText}>Continue Shopping</Text>
                  </Pressable>

                  <Pressable
                    style={styles.secondarySuccessBtn}
                    onPress={() => {
                      setShowOrderSuccessModal(false);
                      router.push('/profile');
                    }}
                  >
                    <Text style={styles.secondarySuccessBtnText}>View Orders</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          </Modal>

          {/* Verifying Payment Overlay */}
          <Modal
            visible={isVerifyingPayment}
            transparent
            animationType="fade"
            onRequestClose={() => {}}
          >
            <View style={[styles.verifyingModalOverlay, { paddingTop: Math.max(insets.top, 24), paddingBottom: Math.max(insets.bottom, 24) }]}>
              <View style={styles.verifyingCard}>
                <ActivityIndicator size="large" color="#F10505" />
                <Text style={styles.verifyingTitle}>Verifying Payment...</Text>
                <Text style={styles.verifyingSub}>Confirming transaction with Gileo server</Text>
              </View>
            </View>
          </Modal>

          {/* Alert Modal */}
          <Modal
            visible={customAlert.visible}
            transparent
            animationType="fade"
            onRequestClose={hideAlertModal}
          >
            <Pressable style={[styles.customAlertOverlay, { paddingTop: Math.max(insets.top, 24), paddingBottom: Math.max(insets.bottom, 24) }]} onPress={hideAlertModal}>
              <Pressable style={styles.customAlertCard} onPress={(e) => e.stopPropagation()}>
                <View style={[styles.customAlertIconBox, { backgroundColor: customAlert.iconColor + '18' }]}>
                  <Ionicons name={customAlert.icon} size={32} color={customAlert.iconColor} />
                </View>

                <Text style={styles.customAlertTitle}>{customAlert.title}</Text>
                <Text style={styles.customAlertMessage}>{customAlert.message}</Text>

                <View style={styles.customAlertActions}>
                  {customAlert.secondaryBtnText && (
                    <Pressable style={styles.customAlertSecondaryBtn} onPress={customAlert.onSecondaryPress}>
                      <Text style={styles.customAlertSecondaryText}>{customAlert.secondaryBtnText}</Text>
                    </Pressable>
                  )}

                  <Pressable style={styles.customAlertPrimaryBtn} onPress={customAlert.onPrimaryPress}>
                    <Text style={styles.customAlertPrimaryText}>{customAlert.primaryBtnText}</Text>
                  </Pressable>
                </View>
              </Pressable>
            </Pressable>
          </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F6F7F9',
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 96,
    gap: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  greetingSubTitle: {
    color: '#64748B',
    fontSize: 13,
    fontWeight: '500',
  },
  headerTitle: {
    color: '#0F172A',
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  cartButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
    position: 'relative',
  },
  cartBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#F10505',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  cartBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  searchBarContainer: {
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 12,
    elevation: 2,
    gap: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#0F172A',
  },
  categoriesRow: {
    gap: 8,
    paddingVertical: 4,
  },
  categoryPill: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1,
  },
  categoryPillActive: {
    backgroundColor: '#F10505',
  },
  categoryText: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '700',
  },
  categoryTextActive: {
    color: '#FFFFFF',
  },
  productGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  productCard: {
    width: '48%',
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    padding: 12,
    gap: 8,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 12,
    elevation: 2,
  },
  cardImageContainer: {
    width: '100%',
    height: 125,
    borderRadius: 18,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  favButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardInfo: {
    gap: 4,
  },
  cardTitle: {
    color: '#0F172A',
    fontSize: 14,
    fontWeight: '700',
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  ratingText: {
    color: '#64748B',
    fontSize: 11,
    fontWeight: '600',
  },
  cardPriceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  cardPrice: {
    color: '#F10505',
    fontSize: 15,
    fontWeight: '800',
  },
  addPillBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FFF1F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.98 }],
  },
  noResultContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    paddingHorizontal: 24,
    gap: 12,
  },
  productCoverImage: {
    width: '100%',
    height: '100%',
    borderRadius: 18,
  },
  outOfStockBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  outOfStockBadgeText: {
    color: '#B45309',
    fontSize: 9,
    fontWeight: '800',
  },
  outOfStockPillBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: '#F1F5F9',
  },
  outOfStockPillText: {
    color: '#94A3B8',
    fontSize: 10,
    fontWeight: '800',
  },
  noResultIconBox: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  noResultTitle: {
    color: '#0F172A',
    fontSize: 18,
    fontWeight: '800',
  },
  noResultSub: {
    color: '#64748B',
    fontSize: 13,
    textAlign: 'center',
  },
  clearSearchBtn: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: '#111111',
    marginTop: 4,
  },
  clearSearchBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  detailOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  detailModalSheet: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: 'hidden',
  },
  modalSafeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  detailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  circleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F8F9FA',
    borderWidth: 1,
    borderColor: '#EAECEF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailScrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 24,
    gap: 20,
  },
  showcaseBoxFull: {
    width: '100%',
    height: 290,
    borderRadius: 24,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    position: 'relative',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  showcaseGalleryContainer: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  detailCoverImageFull: {
    width: '100%',
    height: '100%',
  },
  imageCounterBadge: {
    position: 'absolute',
    top: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  imageCounterText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  galleryNavBtn: {
    position: 'absolute',
    top: '50%',
    marginTop: -20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 3,
  },
  galleryNavBtnLeft: {
    left: 12,
  },
  galleryNavBtnRight: {
    right: 12,
  },
  thumbnailsSection: {
    gap: 8,
  },
  thumbnailsHeaderTitle: {
    color: '#0F172A',
    fontSize: 13,
    fontWeight: '800',
  },
  thumbnailListContainerRow: {
    flexDirection: 'row',
    gap: 10,
  },
  thumbnailCard: {
    width: 62,
    height: 62,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
    position: 'relative',
  },
  thumbnailCardSelected: {
    borderColor: '#F10505',
  },
  thumbnailCardImg: {
    width: '100%',
    height: '100%',
  },
  thumbnailActiveCheck: {
    position: 'absolute',
    top: 2,
    right: 2,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#F10505',
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailTitleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  detailTitle: {
    color: '#0F172A',
    fontSize: 22,
    fontWeight: '800',
  },
  detailRatingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  detailRatingText: {
    color: '#64748B',
    fontSize: 13,
    fontWeight: '600',
  },
  detailPrice: {
    color: '#F10505',
    fontSize: 22,
    fontWeight: '800',
  },
  sectionGroup: {
    gap: 8,
  },
  sectionHeaderTitle: {
    color: '#0F172A',
    fontSize: 14,
    fontWeight: '800',
  },
  detailDescriptionText: {
    color: '#64748B',
    fontSize: 14,
    lineHeight: 22,
  },
  colorsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  colorSwatch: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorSwatchSelected: {
    borderWidth: 3,
    borderColor: '#0F172A',
  },
  sizesRow: {
    flexDirection: 'row',
    gap: 10,
  },
  sizeChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: '#F8F9FA',
    borderWidth: 1,
    borderColor: '#EAECEF',
  },
  sizeChipSelected: {
    backgroundColor: '#111111',
    borderColor: '#111111',
  },
  sizeText: {
    color: '#0F172A',
    fontSize: 13,
    fontWeight: '600',
  },
  sizeTextSelected: {
    color: '#FFFFFF',
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  stepperBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#F8F9FA',
    borderWidth: 1,
    borderColor: '#EAECEF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperValue: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  detailFooter: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  addCartBtn: {
    flex: 1,
    height: 54,
    borderRadius: 999,
    backgroundColor: '#F8F9FA',
    borderWidth: 1,
    borderColor: '#EAECEF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addCartBtnText: {
    color: '#0F172A',
    fontSize: 15,
    fontWeight: '700',
  },
  buyNowBtn: {
    flex: 1,
    height: 54,
    borderRadius: 999,
    backgroundColor: '#F10505',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buyNowBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  cartHeaderTitle: {
    color: '#0F172A',
    fontSize: 18,
    fontWeight: '800',
  },
  emptyCartContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 12,
  },
  emptyCartTitle: {
    color: '#0F172A',
    fontSize: 18,
    fontWeight: '800',
  },
  emptyCartSub: {
    color: '#64748B',
    fontSize: 13,
    textAlign: 'center',
  },
  cartListContent: {
    paddingHorizontal: 20,
    paddingBottom: 24,
    gap: 12,
  },
  cartItemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2,
    gap: 12,
  },
  cartIconBox: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: '#FFF1F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cartItemTitle: {
    color: '#0F172A',
    fontSize: 14,
    fontWeight: '700',
  },
  cartItemMeta: {
    color: '#64748B',
    fontSize: 11,
  },
  cartItemPrice: {
    color: '#F10505',
    fontSize: 13,
    fontWeight: '800',
  },
  stepperRowSmall: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stepperBtnSmall: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#F8F9FA',
    borderWidth: 1,
    borderColor: '#EAECEF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperValueSmall: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  cartFooter: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    gap: 12,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  totalLabel: {
    color: '#64748B',
    fontSize: 14,
    fontWeight: '600',
  },
  totalValue: {
    color: '#0F172A',
    fontSize: 22,
    fontWeight: '800',
  },
  checkoutBtn: {
    height: 54,
    borderRadius: 999,
    backgroundColor: '#F10505',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkoutBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  checkoutContent: {
    paddingHorizontal: 20,
    paddingBottom: 32,
    gap: 16,
  },
  paystackNoticeBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 16,
    borderRadius: 20,
    backgroundColor: '#FFF1F2',
    borderWidth: 1,
    borderColor: '#FECDD3',
  },
  paystackNoticeTitle: {
    color: '#F10505',
    fontSize: 14,
    fontWeight: '800',
  },
  paystackNoticeSub: {
    color: '#9F1239',
    fontSize: 12,
    lineHeight: 18,
  },
  inputField: {
    height: 52,
    borderRadius: 16,
    backgroundColor: '#F8F9FA',
    borderWidth: 1,
    borderColor: '#EAECEF',
    paddingHorizontal: 16,
    color: '#0F172A',
    fontSize: 14,
  },
  orderSuccessContainer: {
    flex: 1,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  successIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#F10505',
    alignItems: 'center',
    justifyContent: 'center',
  },
  successTitle: {
    color: '#0F172A',
    fontSize: 24,
    fontWeight: '800',
  },
  successRef: {
    color: '#F10505',
    fontSize: 14,
    fontWeight: '800',
  },
  paystackLaunchBtn: {
    height: 52,
    borderRadius: 999,
    backgroundColor: '#F10505',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    width: '100%',
  },
  paystackLaunchBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  customAlertOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  customAlertCard: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 28,
    backgroundColor: '#FFFFFF',
    padding: 24,
    alignItems: 'center',
    gap: 12,
  },
  customAlertIconBox: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  customAlertTitle: {
    color: '#0F172A',
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
  },
  customAlertMessage: {
    color: '#64748B',
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
  },
  customAlertActions: {
    width: '100%',
    gap: 10,
    marginTop: 8,
  },
  customAlertPrimaryBtn: {
    height: 48,
    borderRadius: 999,
    backgroundColor: '#F10505',
    alignItems: 'center',
    justifyContent: 'center',
  },
  customAlertPrimaryText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  customAlertSecondaryBtn: {
    height: 48,
    borderRadius: 999,
    backgroundColor: '#F8F9FA',
    borderWidth: 1,
    borderColor: '#EAECEF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  customAlertSecondaryText: {
    color: '#0F172A',
    fontSize: 14,
    fontWeight: '600',
  },
  successModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  successCard: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 28,
    backgroundColor: '#FFFFFF',
    padding: 24,
    alignItems: 'center',
    gap: 12,
    elevation: 8,
  },
  successBadgeBox: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  successHeading: {
    color: '#0F172A',
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
  },
  successMessage: {
    color: '#64748B',
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  orderRefBadge: {
    backgroundColor: '#F8F9FA',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    alignItems: 'center',
    width: '100%',
    marginVertical: 4,
  },
  orderRefLabel: {
    color: '#94A3B8',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  orderRefValue: {
    color: '#F10505',
    fontSize: 14,
    fontWeight: '800',
    marginTop: 2,
  },
  orderTotalPaidText: {
    color: '#10B981',
    fontSize: 15,
    fontWeight: '800',
  },
  successActionButtons: {
    width: '100%',
    gap: 10,
    marginTop: 8,
  },
  primarySuccessBtn: {
    height: 50,
    borderRadius: 999,
    backgroundColor: '#F10505',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primarySuccessBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  secondarySuccessBtn: {
    height: 48,
    borderRadius: 999,
    backgroundColor: '#F8F9FA',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondarySuccessBtnText: {
    color: '#0F172A',
    fontSize: 14,
    fontWeight: '600',
  },
  verifyingModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  verifyingCard: {
    width: '100%',
    maxWidth: 320,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    padding: 28,
    alignItems: 'center',
    gap: 12,
  },
  verifyingTitle: {
    color: '#0F172A',
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
  },
  verifyingSub: {
    color: '#64748B',
    fontSize: 13,
    textAlign: 'center',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerLeftContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    marginRight: 10,
  },
  headerAvatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerAvatarInitial: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
  headerTextGroup: {
    flex: 1,
  },
  headerHelloText: {
    color: '#0F172A',
    fontSize: 16,
    fontWeight: '800',
  },
  headerSubText: {
    color: '#64748B',
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
  },
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerIconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
    position: 'relative',
  },
  notifDot: {
    position: 'absolute',
    top: 11,
    right: 11,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#F10505',
  },
  searchCardWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingHorizontal: 16,
    height: 50,
    gap: 12,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1,
  },
  searchInputField: {
    flex: 1,
    color: '#0F172A',
    fontSize: 14,
    fontWeight: '500',
  },
  marketplaceGridRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
  },
  marketplaceGridCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 10,
    gap: 8,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
    marginBottom: 4,
  },
  marketplaceGridImageContainer: {
    width: '100%',
    height: 120,
    borderRadius: 14,
    backgroundColor: '#F8FAFC',
    overflow: 'hidden',
    position: 'relative',
  },
  marketplaceGridCoverImage: {
    width: '100%',
    height: '100%',
  },
  marketplaceGridIconBox: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
  },
  ratingBadgePill: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(255,255,255,0.92)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 8,
  },
  ratingBadgeText: {
    color: '#0F172A',
    fontSize: 10,
    fontWeight: '700',
  },
  marketplaceCategory: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '600',
  },
  marketplaceTitle: {
    color: '#0F172A',
    fontSize: 13,
    fontWeight: '700',
  },
  marketplacePrice: {
    color: '#0F172A',
    fontSize: 13,
    fontWeight: '800',
    marginTop: 2,
  },
  viewProductPillBtn: {
    backgroundColor: colors.primary,
    paddingVertical: 8,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  viewProductPillText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  promoBannerCard: {
    backgroundColor: '#FFF1F2',
    borderRadius: 24,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
    marginBottom: 4,
    borderWidth: 1,
    borderColor: '#FFE4E6',
  },
  promoBadgeText: {
    color: '#F10505',
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 1.2,
  },
  promoTitleText: {
    color: '#0F172A',
    fontSize: 17,
    fontWeight: '800',
    marginTop: 2,
  },
  promoSubText: {
    color: '#475569',
    fontSize: 12,
    lineHeight: 18,
    marginTop: 3,
  },
  promoExploreBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
    alignSelf: 'flex-start',
    marginTop: 10,
  },
  promoExploreBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  promoIllustrationBox: {
    width: 60,
    height: 60,
    borderRadius: 20,
    backgroundColor: '#FFE4E6',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 14,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  sectionTitle: {
    color: '#0F172A',
    fontSize: 16,
    fontWeight: '700',
  },
  seeAllText: {
    color: '#64748B',
    fontSize: 13,
    fontWeight: '600',
  },
  gridPriceAndAddRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  circularQuickAddBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  nikeStyleCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 12,
    gap: 12,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 14,
    elevation: 3,
    marginBottom: 4,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  nikeImageContainer: {
    width: '100%',
    height: 220,
    borderRadius: 18,
    backgroundColor: '#F8FAFC',
    overflow: 'hidden',
    position: 'relative',
  },
  nikeCoverImage: {
    width: '100%',
    height: '100%',
  },
  nikeIconBox: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
  },
  nikeTopLeftBadge: {
    position: 'absolute',
    top: 12,
    left: 12,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  nikeTopLeftBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  nikeTopRightIconBtn: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  nikeImageDotsRow: {
    position: 'absolute',
    bottom: 12,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 5,
  },
  nikeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.5)',
  },
  nikeDotActive: {
    width: 16,
    backgroundColor: '#FFFFFF',
  },
  nikeCardBody: {
    paddingHorizontal: 4,
    gap: 6,
  },
  nikeProductTitle: {
    color: '#0F172A',
    fontSize: 16,
    fontWeight: '800',
  },
  nikeProductSub: {
    color: '#94A3B8',
    fontSize: 13,
    fontWeight: '600',
  },
  nikeProductDesc: {
    color: '#64748B',
    fontSize: 12,
    lineHeight: 18,
  },
  nikeCardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
    paddingTop: 8,
  },
  nikePricePill: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
  },
  nikePriceText: {
    color: '#0F172A',
    fontSize: 15,
    fontWeight: '800',
  },
  nikeBuyNowBtn: {
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 999,
  },
  nikeBuyNowText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  cartBadgeCountBox: {
    position: 'absolute',
    top: 6,
    right: 6,
    backgroundColor: colors.primary,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  cartBadgeCountText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
  },
  checkoutSummaryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 18,
    gap: 12,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 2,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  summaryLabel: {
    color: '#64748B',
    fontSize: 13,
    fontWeight: '500',
  },
  summaryValue: {
    color: '#0F172A',
    fontSize: 14,
    fontWeight: '700',
  },
  summaryValueFree: {
    color: '#10B981',
    fontSize: 14,
    fontWeight: '800',
  },
  summaryTotalRow: {
    marginTop: 4,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  summaryTotalLabel: {
    color: '#0F172A',
    fontSize: 15,
    fontWeight: '800',
  },
  summaryTotalValue: {
    color: colors.primary,
    fontSize: 16,
    fontWeight: '800',
  },
  checkoutFormCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 18,
    gap: 14,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 2,
  },
  formInputLabel: {
    color: '#334155',
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
  },
  paystackNoticeCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 18,
    gap: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 2,
  },
  paystackBrandBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  paystackBrandText: {
    color: '#047857',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  paystackMainHeading: {
    color: '#0F172A',
    fontSize: 15,
    fontWeight: '800',
    marginTop: 2,
  },
  paystackSubDesc: {
    color: '#64748B',
    fontSize: 12,
    lineHeight: 18,
  },
  inlineErrorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderRadius: 16,
    padding: 14,
    gap: 10,
    borderWidth: 1,
    borderColor: '#FEE2E2',
    marginBottom: 4,
  },
  inlineErrorText: {
    flex: 1,
    color: '#991B1B',
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 18,
  },
});
