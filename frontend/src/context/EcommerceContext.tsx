import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';

export interface Customer {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  address: string | null;
}

export interface CartItem {
  id: number;
  product_id: number;
  quantity: number;
  name: string;
  sku: string;
  brand: string;
  selling_price: string;
  stock_qty: number;
  image_path: string | null;
}

interface EcommerceContextType {
  customer: Customer | null;
  customerToken: string | null;
  cartItems: CartItem[];
  cartId: number | null;
  loading: boolean;
  cartLoading: boolean;
  loginCustomer: (token: string, customerData: Customer) => void;
  logoutCustomer: () => void;
  fetchCart: () => Promise<void>;
  addToCart: (productId: number, quantity: number) => Promise<{ success: boolean; message: string }>;
  updateCartItem: (productId: number, quantity: number) => Promise<{ success: boolean; message: string }>;
  removeFromCart: (productId: number) => Promise<{ success: boolean; message: string }>;
  checkoutCart: (payload: { shipping_address: string; payment_method: string; discount: number; tax: number; warehouse_id?: number }) => Promise<{ success: boolean; data?: any; message: string }>;
}

const EcommerceContext = createContext<EcommerceContextType | undefined>(undefined);

export const EcommerceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [customerToken, setCustomerToken] = useState<string | null>(localStorage.getItem('customerToken'));
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [cartId, setCartId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [cartLoading, setCartLoading] = useState(false);

  const fetchCart = async () => {
    if (!localStorage.getItem('customerToken')) {
      setCartItems([]);
      setCartId(null);
      return;
    }

    setCartLoading(true);
    try {
      const response = await api.get('/ecommerce/cart');
      if (response.data.success) {
        setCartItems(response.data.data.items);
        setCartId(response.data.data.cart_id);
      }
    } catch (error) {
      console.error('Failed to fetch shopping cart:', error);
    } finally {
      setCartLoading(false);
    }
  };

  useEffect(() => {
    const checkCustomerAuth = async () => {
      const storedToken = localStorage.getItem('customerToken');
      if (storedToken) {
        try {
          const response = await api.get('/ecommerce/auth/me');
          if (response.data.success) {
            setCustomer(response.data.customer);
            await fetchCart();
          } else {
            logoutCustomer();
          }
        } catch (error) {
          console.error('Customer session validation failed:', error);
          logoutCustomer();
        }
      }
      setLoading(false);
    };

    checkCustomerAuth();
  }, [customerToken]);

  // Refetch cart if customer changes
  useEffect(() => {
    if (customer) {
      fetchCart();
    } else {
      setCartItems([]);
      setCartId(null);
    }
  }, [customer]);

  const loginCustomer = (newToken: string, customerData: Customer) => {
    localStorage.setItem('customerToken', newToken);
    setCustomerToken(newToken);
    setCustomer(customerData);
  };

  const logoutCustomer = () => {
    localStorage.removeItem('customerToken');
    setCustomerToken(null);
    setCustomer(null);
    setCartItems([]);
    setCartId(null);
  };

  const addToCart = async (productId: number, quantity: number) => {
    try {
      const response = await api.post('/ecommerce/cart/add', { product_id: productId, quantity });
      if (response.data.success) {
        await fetchCart();
        return { success: true, message: response.data.message };
      }
      return { success: false, message: response.data.message || 'Failed to add item to cart.' };
    } catch (error: any) {
      console.error('Error adding to cart:', error);
      return { success: false, message: error.response?.data?.message || 'Server connection issue.' };
    }
  };

  const updateCartItem = async (productId: number, quantity: number) => {
    try {
      const response = await api.put('/ecommerce/cart/update', { product_id: productId, quantity });
      if (response.data.success) {
        await fetchCart();
        return { success: true, message: response.data.message };
      }
      return { success: false, message: response.data.message || 'Failed to update cart.' };
    } catch (error: any) {
      console.error('Error updating cart:', error);
      return { success: false, message: error.response?.data?.message || 'Server connection issue.' };
    }
  };

  const removeFromCart = async (productId: number) => {
    try {
      const response = await api.post('/ecommerce/cart/remove', { product_id: productId });
      if (response.data.success) {
        await fetchCart();
        return { success: true, message: response.data.message };
      }
      return { success: false, message: response.data.message || 'Failed to remove item.' };
    } catch (error: any) {
      console.error('Error removing from cart:', error);
      return { success: false, message: error.response?.data?.message || 'Server connection issue.' };
    }
  };

  const checkoutCart = async (payload: { shipping_address: string; payment_method: string; discount: number; tax: number; warehouse_id?: number }) => {
    try {
      const response = await api.post('/ecommerce/orders', payload);
      if (response.data.success) {
        setCartItems([]); // Clear local cart
        return { success: true, data: response.data.data, message: response.data.message };
      }
      return { success: false, message: response.data.message || 'Failed to checkout.' };
    } catch (error: any) {
      console.error('Error checking out:', error);
      return { success: false, message: error.response?.data?.message || 'Checkout failed.' };
    }
  };

  return (
    <EcommerceContext.Provider value={{ 
      customer, 
      customerToken, 
      cartItems, 
      cartId, 
      loading, 
      cartLoading, 
      loginCustomer, 
      logoutCustomer,
      fetchCart,
      addToCart,
      updateCartItem,
      removeFromCart,
      checkoutCart
    }}>
      {children}
    </EcommerceContext.Provider>
  );
};

export const useEcommerce = () => {
  const context = useContext(EcommerceContext);
  if (context === undefined) {
    throw new Error('useEcommerce must be used within an EcommerceProvider');
  }
  return context;
};
