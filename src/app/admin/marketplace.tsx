import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { SafeAreaView } from 'react-native-safe-area-context';
import { apiRequest } from '../../services/api';
import { colors, formatKobo } from '../../theme/colors';

type ProductItem = {
  id: string;
  slug: string;
  title: string;
  category?: string | null;
  categoryName?: string | null;
  description: string;
  priceKobo: number;
  stock: number;
  status: string;
  images?: any;
};

type OrderItem = {
  id: string;
  reference: string;
  clientName: string;
  status: string;
  totalKobo: number;
  createdAt: string;
};

function getCategoryName(prod: any): string {
  if (!prod) return 'Gileo Products';
  if (typeof prod.categoryName === 'string' && prod.categoryName.trim()) return prod.categoryName.trim();
  if (typeof prod.category === 'string' && prod.category.trim()) return prod.category.trim();
  if (typeof prod.category === 'object' && prod.category?.name) return String(prod.category.name).trim();
  return 'Gileo Products';
}

function getAllImageUrls(prod: any): string[] {
  if (!prod) return [];
  if (Array.isArray(prod.images) && prod.images.length > 0) {
    return prod.images.filter((img: any) => typeof img === 'string' && img.trim().length > 0);
  }
  if (typeof prod.images === 'object' && Array.isArray(prod.images?.urls)) {
    return prod.images.urls.filter((img: any) => typeof img === 'string' && img.trim().length > 0);
  }
  if (typeof prod.coverImage === 'string' && prod.coverImage.trim()) return [prod.coverImage.trim()];
  if (typeof prod.imageUrl === 'string' && prod.imageUrl.trim()) return [prod.imageUrl.trim()];
  return [];
}

export default function MarketplaceManagementScreen() {
  const [activeSection, setActiveSection] = useState<'CATALOG' | 'ORDERS'>('CATALOG');

  // Marketplace Data State
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [orders, setOrders] = useState<OrderItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Orders Search & Filter State
  const [orderSearchQuery, setOrderSearchQuery] = useState('');
  const [activeOrderStatusFilter, setActiveOrderStatusFilter] = useState<'ALL' | 'PAID' | 'PROCESSING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED'>('ALL');
  const [orderDateSort, setOrderDateSort] = useState<'NEWEST' | 'OLDEST'>('NEWEST');

  // Modal State: Create/Edit Product
  const [editingProduct, setEditingProduct] = useState<ProductItem | null>(null);
  const [isNewProduct, setIsNewProduct] = useState(false);
  const [prodTitle, setProdTitle] = useState('');
  const [prodSlug, setProdSlug] = useState('');
  const [prodCategory, setProdCategory] = useState('Gileo Scrubs');
  const [prodPriceNaira, setProdPriceNaira] = useState('');
  const [prodStock, setProdStock] = useState('20');
  const [prodDesc, setProdDesc] = useState('');
  const [prodImages, setProdImages] = useState<string[]>([]);
  const [prodStatus, setProdStatus] = useState('PUBLISHED');
  const [isSavingProduct, setIsSavingProduct] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);

  const fetchMarketplaceData = async () => {
    try {
      const [execRes, allProdsRes] = await Promise.allSettled([
        apiRequest<any>('/admin/dashboard'),
        apiRequest<any[]>('/shop/products'),
      ]);

      if (allProdsRes.status === 'fulfilled' && Array.isArray(allProdsRes.value)) {
        setProducts(allProdsRes.value);
      } else if (execRes.status === 'fulfilled' && execRes.value?.marketplace?.products) {
        setProducts(execRes.value.marketplace.products);
      }

      if (execRes.status === 'fulfilled' && execRes.value?.marketplace?.orders) {
        setOrders(execRes.value.marketplace.orders);
      }
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    void fetchMarketplaceData();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    void fetchMarketplaceData();
  };

  const handlePickAndUploadImage = async () => {
    try {
      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permissionResult.granted) {
        Alert.alert('Permission Required', 'Access to photo gallery is required to upload product images.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsMultipleSelection: true,
        selectionLimit: 10,
        quality: 0.8,
        base64: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setIsUploadingImage(true);

        const newUploadedUrls: string[] = [];

        for (const asset of result.assets) {
          let uploadedUrl = asset.uri;
          if (asset.base64) {
            const base64Data = `data:image/jpeg;base64,${asset.base64}`;
            try {
              const uploadRes = await apiRequest<any>('/upload/cloudinary', {
                method: 'POST',
                body: JSON.stringify({ file: base64Data }),
              });
              if (uploadRes?.url) {
                uploadedUrl = uploadRes.url;
              }
            } catch {}
          }
          newUploadedUrls.push(uploadedUrl);
        }

        setProdImages((prev) => [...prev, ...newUploadedUrls]);
        Alert.alert('Images Added', `${newUploadedUrls.length} product image(s) uploaded and added.`);
      }
    } catch (err: any) {
      Alert.alert('Image Upload Error', err?.message || 'Could not upload product images.');
    } finally {
      setIsUploadingImage(false);
    }
  };

  const removeImageAt = (index: number) => {
    setProdImages((prev) => prev.filter((_, i) => i !== index));
  };

  const openNewProductModal = () => {
    setIsNewProduct(true);
    setEditingProduct({
      id: '',
      slug: '',
      title: '',
      description: '',
      priceKobo: 1500000,
      stock: 20,
      status: 'PUBLISHED',
    });
    setProdTitle('');
    setProdSlug('');
    setProdCategory('Gileo Scrubs');
    setProdPriceNaira('15000');
    setProdStock('20');
    setProdDesc('');
    setProdImages([]);
    setProdStatus('PUBLISHED');
  };

  const openEditProductModal = (prod: ProductItem) => {
    setIsNewProduct(false);
    setEditingProduct(prod);
    setProdTitle(prod.title || '');
    setProdSlug(prod.slug || '');
    setProdCategory(getCategoryName(prod));
    setProdPriceNaira(Math.round((prod.priceKobo || 0) / 100).toString());
    setProdStock((prod.stock ?? 20).toString());
    setProdDesc(prod.description || '');
    setProdImages(getAllImageUrls(prod));
    setProdStatus(prod.status || 'PUBLISHED');
  };

  const handleSaveProduct = async () => {
    if (!prodTitle.trim() || !prodPriceNaira.trim()) {
      Alert.alert('Required Fields', 'Please enter product title and price.');
      return;
    }

    setIsSavingProduct(true);
    try {
      const priceNum = parseFloat(prodPriceNaira) || 0;
      const priceKobo = Math.round(priceNum * 100);
      const stockNum = parseInt(prodStock, 10) || 0;
      const generatedSlug = prodSlug.trim() || prodTitle.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-');

      const body = {
        title: prodTitle.trim(),
        slug: generatedSlug,
        categoryName: prodCategory.trim(),
        priceKobo,
        stock: stockNum,
        description: prodDesc.trim() || 'Premium Gileo medical supply product.',
        status: prodStatus,
        images: prodImages,
        coverImage: prodImages[0] || undefined,
      };

      if (isNewProduct) {
        await apiRequest('/shop/products', {
          method: 'POST',
          body: JSON.stringify(body),
        });
        Alert.alert('Product Created', 'New product added to catalog! Reflected live on customer marketplace.');
      } else {
        await apiRequest(`/shop/products/${editingProduct?.id}`, {
          method: 'PATCH',
          body: JSON.stringify(body),
        });
        Alert.alert('Product Updated', 'Product catalog updated! Reflected live on customer marketplace.');
      }

      setEditingProduct(null);
      void fetchMarketplaceData();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to save product.');
    } finally {
      setIsSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    Alert.alert('Confirm Delete', 'Are you sure you want to delete this product from the marketplace?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await apiRequest(`/shop/products/${productId}`, { method: 'DELETE' });
            Alert.alert('Deleted', 'Product deleted from marketplace.');
            void fetchMarketplaceData();
          } catch (err: any) {
            Alert.alert('Error', err?.message || 'Failed to delete product.');
          }
        },
      },
    ]);
  };

  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);

  const handleUpdateOrderStatus = async (orderId: string, nextStatus: string) => {
    setUpdatingOrderId(orderId);
    try {
      await apiRequest(`/shop/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      Alert.alert('Order Updated', `Fulfillment status changed to ${nextStatus}.`);
      void fetchMarketplaceData();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to update order status.');
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const filteredOrders = orders
    .filter((ord) => {
      if (orderSearchQuery.trim()) {
        const q = orderSearchQuery.toLowerCase().trim();
        const matchesRef = ord.reference.toLowerCase().includes(q);
        const matchesClient = ord.clientName.toLowerCase().includes(q);
        const matchesStatus = ord.status.toLowerCase().includes(q);
        if (!matchesRef && !matchesClient && !matchesStatus) return false;
      }

      if (activeOrderStatusFilter === 'PAID') return ord.status === 'PAID' || ord.status === 'PENDING_PAYMENT';
      if (activeOrderStatusFilter === 'PROCESSING') return ord.status === 'PROCESSING' || ord.status === 'FULFILMENT';
      if (activeOrderStatusFilter === 'SHIPPED') return ord.status === 'SHIPPED';
      if (activeOrderStatusFilter === 'DELIVERED') return ord.status === 'DELIVERED';
      if (activeOrderStatusFilter === 'CANCELLED') return ord.status === 'CANCELLED';

      return true;
    })
    .sort((a, b) => {
      const timeA = new Date(a.createdAt).getTime();
      const timeB = new Date(b.createdAt).getTime();
      return orderDateSort === 'NEWEST' ? timeB - timeA : timeA - timeB;
    });

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Page Header Bar */}
      <View style={styles.headerBar}>
        <TouchableOpacity style={styles.backBtnCircle} onPress={() => router.back()} hitSlop={8}>
          <Ionicons name="chevron-back" size={22} color="#0F172A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Marketplace & Inventory</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        {/* 2-Section Switcher Pills */}
        <View style={styles.sectionPillsRow}>
          <TouchableOpacity
            style={[styles.sectionPillBtn, activeSection === 'CATALOG' && styles.sectionPillBtnActive]}
            onPress={() => setActiveSection('CATALOG')}
            activeOpacity={0.8}
          >
            <Ionicons name="cart" size={17} color={activeSection === 'CATALOG' ? '#FFFFFF' : colors.primary} />
            <Text
              style={[styles.sectionPillText, activeSection === 'CATALOG' && styles.sectionPillTextActive]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
            >
              Product Catalog ({products.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.sectionPillBtn, activeSection === 'ORDERS' && styles.sectionPillBtnActive]}
            onPress={() => setActiveSection('ORDERS')}
            activeOpacity={0.8}
          >
            <Ionicons name="bag-check" size={17} color={activeSection === 'ORDERS' ? '#FFFFFF' : colors.primary} />
            <Text
              style={[styles.sectionPillText, activeSection === 'ORDERS' && styles.sectionPillTextActive]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
            >
              Marketplace Orders ({orders.length})
            </Text>
          </TouchableOpacity>
        </View>

        {isLoading ? (
          <View style={styles.centerLoading}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.loadingText}>Loading marketplace management data...</Text>
          </View>
        ) : activeSection === 'CATALOG' ? (
          /* SECTION 1: PRODUCT CATALOG & INVENTORY MANAGEMENT */
          <View style={{ gap: 14 }}>
            <View style={styles.sectionHeaderBetween}>
              <View>
                <Text style={styles.sectionHeading}>Live Customer Marketplace Products</Text>
                <Text style={styles.pageSubHeading}>Edits made here reflect immediately on customer shop page.</Text>
              </View>

              <TouchableOpacity style={styles.addProductBtn} onPress={openNewProductModal} activeOpacity={0.8}>
                <Ionicons name="add-circle" size={18} color="#FFFFFF" />
                <Text style={styles.addProductBtnText}>Add Medical Product</Text>
              </TouchableOpacity>
            </View>

            {products.map((prod) => {
              const allImgs = getAllImageUrls(prod);

              return (
                <View key={prod.id} style={styles.productCard}>
                  <View style={styles.cardHeaderRow}>
                    <View style={styles.categoryPill}>
                      <Text style={styles.categoryPillText}>{getCategoryName(prod)}</Text>
                    </View>

                    <View
                      style={[
                        styles.stockPill,
                        (prod.stock ?? 20) <= 5 ? { backgroundColor: '#FEF2F2' } : { backgroundColor: '#DCFCE7' },
                      ]}
                    >
                      <Text
                        style={[
                          styles.stockPillText,
                          (prod.stock ?? 20) <= 5 ? { color: '#EF4444' } : { color: '#16A34A' },
                        ]}
                      >
                        Stock: {prod.stock ?? 20} Units
                      </Text>
                    </View>
                  </View>

                  {/* Multi-Image Gallery Strip / Title Row */}
                  <View style={{ gap: 8 }}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={styles.productTitleText}>{prod.title}</Text>
                      <Text style={styles.priceTagText}>{formatKobo(prod.priceKobo)}</Text>
                    </View>

                    {allImgs.length > 0 ? (
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 4 }}>
                        {allImgs.map((imgUri, idx) => (
                          <Image key={idx} source={{ uri: imgUri }} style={styles.productGalleryThumb} />
                        ))}
                      </ScrollView>
                    ) : (
                      <View style={styles.productIconCircle}>
                        <Ionicons name="bag-handle" size={20} color={colors.primary} />
                      </View>
                    )}
                  </View>

                  {prod.description && <Text style={styles.productDescText}>{prod.description}</Text>}

                  {/* Card Action Buttons */}
                  <View style={styles.productActionsRow}>
                    <TouchableOpacity style={styles.editBtn} onPress={() => openEditProductModal(prod)}>
                      <Ionicons name="create-outline" size={16} color={colors.primary} />
                      <Text style={styles.editBtnText}>Edit Product & Images</Text>
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.deleteBtn} onPress={() => handleDeleteProduct(prod.id)}>
                      <Ionicons name="trash-outline" size={16} color="#EF4444" />
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })}
          </View>
        ) : (
          /* SECTION 2: MARKETPLACE CUSTOMER ORDERS & DELIVERIES (WITH UNCONGESTED SEARCH & FILTERS) */
          <View style={{ gap: 14 }}>
            <Text style={styles.sectionHeading}>Marketplace Orders & Delivery Fulfillment</Text>

            {/* Live Order Search Input */}
            <View style={styles.orderSearchBox}>
              <Ionicons name="search-outline" size={16} color="#64748B" />
              <TextInput
                value={orderSearchQuery}
                onChangeText={setOrderSearchQuery}
                placeholder="Search orders by reference #, client name, or status..."
                placeholderTextColor="#94A3B8"
                style={styles.orderSearchInput}
              />
              {orderSearchQuery.length > 0 && (
                <Pressable onPress={() => setOrderSearchQuery('')} hitSlop={8}>
                  <Ionicons name="close-circle" size={16} color="#64748B" />
                </Pressable>
              )}
            </View>

            {/* Order Status Filter Pills */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {[
                { key: 'ALL', label: `All Orders (${orders.length})` },
                { key: 'PROCESSING', label: `Processing (${orders.filter((o) => o.status === 'PROCESSING').length})` },
                { key: 'SHIPPED', label: `Shipped (${orders.filter((o) => o.status === 'SHIPPED').length})` },
                { key: 'DELIVERED', label: `Delivered (${orders.filter((o) => o.status === 'DELIVERED').length})` },
                { key: 'PAID', label: `Paid (${orders.filter((o) => o.status === 'PAID' || o.status === 'PENDING_PAYMENT').length})` },
              ].map((filter) => (
                <TouchableOpacity
                  key={filter.key}
                  style={[styles.chipPill, activeOrderStatusFilter === filter.key && styles.chipPillActive]}
                  onPress={() => setActiveOrderStatusFilter(filter.key as any)}
                >
                  <Text style={[styles.chipPillText, activeOrderStatusFilter === filter.key && styles.chipPillTextActive]}>
                    {filter.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {/* Date Sort Toggle Row */}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 }}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: '#64748B' }}>
                Showing {filteredOrders.length} order(s)
              </Text>

              <TouchableOpacity
                style={styles.sortToggleBtn}
                onPress={() => setOrderDateSort(orderDateSort === 'NEWEST' ? 'OLDEST' : 'NEWEST')}
              >
                <Ionicons name="swap-vertical" size={14} color={colors.primary} />
                <Text style={styles.sortToggleBtnText}>
                  Sort: {orderDateSort === 'NEWEST' ? 'Newest First' : 'Oldest First'}
                </Text>
              </TouchableOpacity>
            </View>

            {filteredOrders.length === 0 ? (
              <View style={styles.emptyBox}>
                <Ionicons name="bag-handle-outline" size={40} color="#CBD5E1" />
                <Text style={styles.emptyTitle}>No matching orders found</Text>
                <Text style={{ fontSize: 12, color: '#64748B', marginTop: 2, textAlign: 'center' }}>
                  Try searching with another order reference or clearing filters.
                </Text>
              </View>
            ) : (
              filteredOrders.map((ord) => {
                const getOrderStepNumber = (status: string) => {
                  switch (status) {
                    case 'DELIVERED':
                      return 5;
                    case 'SHIPPED':
                      return 4;
                    case 'FULFILMENT':
                    case 'PROCESSING':
                      return 2;
                    case 'PAID':
                    case 'PENDING_PAYMENT':
                    default:
                      return 1;
                  }
                };

                const ORDER_WORKFLOW_STEPS = [
                  { step: 1, label: 'Paid' },
                  { step: 2, label: 'Processing' },
                  { step: 3, label: 'Fulfilment' },
                  { step: 4, label: 'Shipped' },
                  { step: 5, label: 'Delivered' },
                ];

                const currentStep = getOrderStepNumber(ord.status);

                return (
                  <View key={ord.id} style={styles.orderCard}>
                    {/* Card Header */}
                    <View style={styles.cardHeaderRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.orderRefText}>Order #{ord.reference}</Text>
                        <Text style={styles.clientNameText}>Client: {ord.clientName}</Text>
                      </View>
                      <Text style={styles.orderTotalText}>{formatKobo(ord.totalKobo)}</Text>
                    </View>

                    {/* VISUAL ORDER PROGRESS STEPPER */}
                    <View style={styles.stepperContainer}>
                      <Text style={styles.stepperTitle}>Order Progress Timeline ({ord.status})</Text>
                      <View style={styles.stepperTrack}>
                        {ORDER_WORKFLOW_STEPS.map((st) => {
                          const isCompleted = st.step <= currentStep;
                          const isCurrent = st.step === currentStep;

                          return (
                            <View key={st.step} style={styles.stepItemCol}>
                              <View
                                style={[
                                  styles.stepDot,
                                  isCompleted && styles.stepDotPassed,
                                  isCurrent && styles.stepDotCurrent,
                                ]}
                              >
                                <Text style={[styles.stepDotText, (isCompleted || isCurrent) && styles.stepDotTextActive]}>
                                  {st.step}
                                </Text>
                              </View>
                              <Text
                                style={[styles.stepLabelText, (isCompleted || isCurrent) && styles.stepLabelTextActive]}
                                numberOfLines={1}
                              >
                                {st.label}
                              </Text>
                            </View>
                          );
                        })}
                      </View>
                    </View>

                    {/* SINGLE SEQUENTIAL NEXT STEP ACTION BUTTON WITH LOADING SPINNER */}
                    <View style={styles.orderActionsRow}>
                      {ord.status === 'DELIVERED' ? (
                        <View style={styles.completedOrderBadge}>
                          <Ionicons name="checkmark-circle" size={16} color="#16A34A" />
                          <Text style={styles.completedOrderBadgeText}>Order Delivered & Completed</Text>
                        </View>
                      ) : ord.status === 'SHIPPED' ? (
                        <TouchableOpacity
                          style={[styles.nextStepDeliverBtn, updatingOrderId === ord.id && { opacity: 0.7 }]}
                          onPress={() => handleUpdateOrderStatus(ord.id, 'DELIVERED')}
                          disabled={updatingOrderId === ord.id}
                          activeOpacity={0.8}
                        >
                          {updatingOrderId === ord.id ? (
                            <ActivityIndicator size="small" color="#FFFFFF" />
                          ) : (
                            <>
                              <Ionicons name="checkmark-circle-outline" size={16} color="#FFFFFF" />
                              <Text style={styles.nextStepBtnText}>Mark Order Delivered (Step 5)</Text>
                            </>
                          )}
                        </TouchableOpacity>
                      ) : ord.status === 'PROCESSING' ? (
                        <TouchableOpacity
                          style={[styles.nextStepShipBtn, updatingOrderId === ord.id && { opacity: 0.7 }]}
                          onPress={() => handleUpdateOrderStatus(ord.id, 'SHIPPED')}
                          disabled={updatingOrderId === ord.id}
                          activeOpacity={0.8}
                        >
                          {updatingOrderId === ord.id ? (
                            <ActivityIndicator size="small" color="#FFFFFF" />
                          ) : (
                            <>
                              <Ionicons name="airplane-outline" size={16} color="#FFFFFF" />
                              <Text style={styles.nextStepBtnText}>Ship Order & Dispatch (Step 4)</Text>
                            </>
                          )}
                        </TouchableOpacity>
                      ) : (
                        <TouchableOpacity
                          style={[styles.nextStepProcessBtn, updatingOrderId === ord.id && { opacity: 0.7 }]}
                          onPress={() => handleUpdateOrderStatus(ord.id, 'PROCESSING')}
                          disabled={updatingOrderId === ord.id}
                          activeOpacity={0.8}
                        >
                          {updatingOrderId === ord.id ? (
                            <ActivityIndicator size="small" color="#FFFFFF" />
                          ) : (
                            <>
                              <Ionicons name="cog-outline" size={16} color="#FFFFFF" />
                              <Text style={styles.nextStepBtnText}>Process Order (Step 2)</Text>
                            </>
                          )}
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                );
              })
            )}
          </View>
        )}
      </ScrollView>

      {/* MODAL: Create or Edit Product */}
      <Modal visible={Boolean(editingProduct)} transparent animationType="slide" onRequestClose={() => setEditingProduct(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <Pressable style={{ flex: 1 }} onPress={() => setEditingProduct(null)} />
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{isNewProduct ? 'Create Medical Product' : 'Edit Medical Product'}</Text>
              <TouchableOpacity onPress={() => setEditingProduct(null)}>
                <Ionicons name="close" size={24} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12 }}>
              <Text style={styles.inputLabel}>Product Title *</Text>
              <TextInput
                value={prodTitle}
                onChangeText={setProdTitle}
                placeholder="e.g. Premium Gileo Clinical Scrubs Set"
                placeholderTextColor="#94A3B8"
                style={styles.modalInput}
              />

              <Text style={styles.inputLabel}>Product Category *</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {['Gileo Scrubs', 'Medical Equipment', 'Nursing Supplies', 'First Aid Kits'].map((cat) => (
                  <TouchableOpacity
                    key={cat}
                    style={[styles.chipPill, prodCategory === cat && styles.chipPillActive]}
                    onPress={() => setProdCategory(cat)}
                  >
                    <Text style={[styles.chipPillText, prodCategory === cat && styles.chipPillTextActive]}>{cat}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.inputLabel}>Price (₦ Naira) *</Text>
              <TextInput
                value={prodPriceNaira}
                onChangeText={setProdPriceNaira}
                placeholder="e.g. 15000"
                placeholderTextColor="#94A3B8"
                keyboardType="numeric"
                style={styles.modalInput}
              />

              <Text style={styles.inputLabel}>Stock Quantity (Units) *</Text>
              <TextInput
                value={prodStock}
                onChangeText={setProdStock}
                placeholder="e.g. 50"
                placeholderTextColor="#94A3B8"
                keyboardType="numeric"
                style={styles.modalInput}
              />

              <Text style={styles.inputLabel}>Product Description</Text>
              <TextInput
                value={prodDesc}
                onChangeText={setProdDesc}
                placeholder="Product specifications, fabric details, sizing..."
                placeholderTextColor="#94A3B8"
                style={[styles.modalInput, { height: 80 }]}
                multiline
              />

              {/* Multi-Image Upload & Multi-Image Gallery Grid */}
              <Text style={styles.inputLabel}>Product Images ({prodImages.length} Uploaded)</Text>
              <View style={{ gap: 10 }}>
                <TouchableOpacity
                  style={[styles.uploadImageBtn, isUploadingImage && { opacity: 0.6 }]}
                  onPress={handlePickAndUploadImage}
                  disabled={isUploadingImage}
                  activeOpacity={0.8}
                >
                  {isUploadingImage ? (
                    <ActivityIndicator size="small" color={colors.primary} />
                  ) : (
                    <>
                      <Ionicons name="cloud-upload-outline" size={18} color={colors.primary} />
                      <Text style={styles.uploadImageBtnText}>Add Product Image</Text>
                    </>
                  )}
                </TouchableOpacity>

                {/* Multi-Image Preview Gallery Grid */}
                {prodImages.length > 0 ? (
                  <View style={styles.multiImageGrid}>
                    {prodImages.map((uri, idx) => (
                      <View key={idx} style={styles.multiImageCard}>
                        <Image source={{ uri }} style={styles.multiImagePic} />
                        <TouchableOpacity style={styles.removeMultiImgBtn} onPress={() => removeImageAt(idx)}>
                          <Ionicons name="close-circle" size={20} color="#EF4444" />
                        </TouchableOpacity>
                      </View>
                    ))}
                  </View>
                ) : null}
              </View>

              <Text style={styles.inputLabel}>Publish Status</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {['PUBLISHED', 'DRAFT'].map((st) => (
                  <TouchableOpacity
                    key={st}
                    style={[styles.chipPill, prodStatus === st && styles.chipPillActive]}
                    onPress={() => setProdStatus(st)}
                  >
                    <Text style={[styles.chipPillText, prodStatus === st && styles.chipPillTextActive]}>{st}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <TouchableOpacity
                style={[styles.submitActionBtn, isSavingProduct && { opacity: 0.7 }]}
                onPress={handleSaveProduct}
                disabled={isSavingProduct}
              >
                {isSavingProduct ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.submitActionBtnText}>Save Product & Stock</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F8FAFC' },
  headerBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 14, backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  backBtnCircle: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  scrollContent: { padding: 16, gap: 14, paddingBottom: 40 },
  pageSubHeading: { fontSize: 12, color: '#64748B', marginBottom: 2 },
  sectionPillsRow: { flexDirection: 'row', gap: 10, marginBottom: 6 },
  sectionPillBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 2,
  },
  sectionPillBtnActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  sectionPillText: { fontSize: 13, fontWeight: '800', color: '#334155', flexShrink: 1 },
  sectionPillTextActive: { color: '#FFFFFF' },
  sectionHeading: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  sectionHeaderBetween: { gap: 8 },
  addProductBtn: { backgroundColor: colors.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 13, paddingHorizontal: 16, borderRadius: 24 },
  addProductBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  centerLoading: { paddingVertical: 40, alignItems: 'center', gap: 10 },
  loadingText: { fontSize: 13, color: '#64748B' },
  emptyBox: { paddingVertical: 40, alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 20, borderWidth: 1, borderColor: '#E2E8F0' },
  emptyTitle: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  productCard: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 16, gap: 10, borderWidth: 1, borderColor: '#E2E8F0' },
  cardHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  categoryPill: { backgroundColor: colors.primarySoft, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 8 },
  categoryPillText: { fontSize: 11, fontWeight: '800', color: colors.primary },
  stockPill: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 12 },
  stockPillText: { fontSize: 10, fontWeight: '800' },
  productThumbnail: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
  },
  productIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  productTitleText: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  priceTagText: { fontSize: 15, fontWeight: '800', color: colors.primary },
  productDescText: { fontSize: 12, color: '#475569', lineHeight: 17 },
  productActionsRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  editBtn: { flex: 1, backgroundColor: colors.primarySoft, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: 20 },
  editBtnText: { color: colors.primary, fontSize: 12, fontWeight: '700' },
  deleteBtn: { backgroundColor: '#FEF2F2', paddingHorizontal: 12, paddingVertical: 10, borderRadius: 20 },
  orderCard: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 16, gap: 8, borderWidth: 1, borderColor: '#E2E8F0' },
  orderRefText: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  statusPill: { backgroundColor: '#F1F5F9', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 8 },
  statusPillText: { fontSize: 10, fontWeight: '800', color: '#475569' },
  clientNameText: { fontSize: 13, fontWeight: '700', color: '#334155' },
  orderTotalText: { fontSize: 13, fontWeight: '800', color: colors.primary },
  orderDateText: { fontSize: 11, color: '#64748B' },
  sortToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  sortToggleBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.primary,
  },
  orderSearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 20,
    paddingHorizontal: 14,
    height: 44,
    gap: 8,
  },
  orderSearchInput: {
    flex: 1,
    fontSize: 12,
    color: '#0F172A',
  },
  stepperContainer: {
    gap: 6,
    marginVertical: 4,
  },
  stepperTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.primary,
    textTransform: 'uppercase',
  },
  stepperTrack: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F1F5F9',
    borderRadius: 14,
    paddingHorizontal: 6,
    paddingVertical: 10,
  },
  stepItemCol: {
    alignItems: 'center',
    gap: 4,
    flex: 1,
  },
  stepDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDotPassed: {
    backgroundColor: colors.primary,
  },
  stepDotCurrent: {
    backgroundColor: '#2563EB',
  },
  stepDotText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748B',
  },
  stepDotTextActive: {
    color: '#FFFFFF',
  },
  stepLabelText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#94A3B8',
  },
  stepLabelTextActive: {
    color: '#0F172A',
  },
  orderActionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  nextStepProcessBtn: {
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderRadius: 24,
    width: '100%',
  },
  nextStepShipBtn: {
    backgroundColor: '#2563EB',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderRadius: 24,
    width: '100%',
  },
  nextStepDeliverBtn: {
    backgroundColor: '#16A34A',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderRadius: 24,
    width: '100%',
  },
  nextStepBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  completedOrderBadge: {
    backgroundColor: '#DCFCE7',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 24,
    width: '100%',
  },
  completedOrderBadgeText: {
    color: '#16A34A',
    fontSize: 13,
    fontWeight: '800',
  },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.45)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: '85%', gap: 14 },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  modalTitle: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  inputLabel: { fontSize: 12, fontWeight: '700', color: '#334155' },
  modalInput: { backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10, fontSize: 13, color: '#0F172A' },
  chipPill: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, backgroundColor: '#F1F5F9' },
  chipPillActive: { backgroundColor: colors.primary },
  chipPillText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  chipPillTextActive: { color: '#FFFFFF' },
  submitActionBtn: { backgroundColor: colors.primary, paddingVertical: 14, borderRadius: 24, alignItems: 'center', marginTop: 8 },
  submitActionBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  uploadImageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: 20,
    paddingVertical: 12,
  },
  uploadImageBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  productGalleryThumb: {
    width: 60,
    height: 60,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  multiImageGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 4,
  },
  multiImageCard: {
    position: 'relative',
    width: 76,
    height: 76,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  multiImagePic: {
    width: '100%',
    height: '100%',
    borderRadius: 12,
  },
  removeMultiImgBtn: {
    position: 'absolute',
    top: 2,
    right: 2,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
  },
});
