import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Modal,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Ellipse, Path } from 'react-native-svg';

interface PawLogoIconProps {
  size?: number;
  color?: string;
}

export const PawLogoIcon: React.FC<PawLogoIconProps> = ({
  size = 56,
  color = '#FFFFFF',
}) => (
  <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
    <Path
      d="M32 33C24.5 33 19 38.8 19 45.2C19 49.4 22.4 52 26.5 52C28.8 52 30.5 51.1 32 51.1C33.5 51.1 35.2 52 37.5 52C41.6 52 45 49.4 45 45.2C45 38.8 39.5 33 32 33Z"
      stroke={color}
      strokeWidth={4.2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Ellipse
      cx="15.5"
      cy="29.5"
      rx="4.5"
      ry="6"
      transform="rotate(-22 15.5 29.5)"
      stroke={color}
      strokeWidth={4}
    />
    <Ellipse
      cx="25.5"
      cy="21"
      rx="4.5"
      ry="6.2"
      transform="rotate(-8 25.5 21)"
      stroke={color}
      strokeWidth={4}
    />
    <Ellipse
      cx="38.5"
      cy="21"
      rx="4.5"
      ry="6.2"
      transform="rotate(8 38.5 21)"
      stroke={color}
      strokeWidth={4}
    />
    <Ellipse
      cx="48.5"
      cy="29.5"
      rx="4.5"
      ry="6"
      transform="rotate(22 48.5 29.5)"
      stroke={color}
      strokeWidth={4}
    />
  </Svg>
);

/**
 * Global semi-transparent dark wait modal shown whenever the app is awaiting
 * a server response (reading, creating, updating, deleting, or authenticating).
 */
export const ServerLoadingModal: React.FC<{ visible: boolean }> = ({
  visible,
}) => {
  const spinValue = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) {
      spinValue.setValue(0);
      return;
    }

    spinValue.setValue(0);
    const loop = Animated.loop(
      Animated.timing(spinValue, {
        toValue: 1,
        duration: 1050,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    loop.start();

    return () => {
      loop.stop();
    };
  }, [spinValue, visible]);

  const rotate = spinValue.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => undefined}
    >
      <View
        style={styles.serverOverlay}
        accessibilityRole="progressbar"
        accessibilityLabel="Aguardando resposta do servidor"
      >
        <Animated.View
          style={[styles.serverLogoWrap, { transform: [{ rotate }] }]}
        >
          <PawLogoIcon size={64} color="#FFFFFF" />
        </Animated.View>
      </View>
    </Modal>
  );
};

/**
 * Branded splash loading screen shown while PetMood initializes fonts and session.
 */
export const AppSplashScreen: React.FC = () => {
  const spinValue = useRef(new Animated.Value(0)).current;
  const pingScale = useRef(new Animated.Value(0.85)).current;
  const pingOpacity = useRef(new Animated.Value(0.55)).current;
  const dot1 = useRef(new Animated.Value(0)).current;
  const dot2 = useRef(new Animated.Value(0)).current;
  const dot3 = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const spinLoop = Animated.loop(
      Animated.timing(spinValue, {
        toValue: 1,
        duration: 2400,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );

    const pingLoop = Animated.loop(
      Animated.parallel([
        Animated.sequence([
          Animated.timing(pingScale, {
            toValue: 1.38,
            duration: 1800,
            easing: Easing.out(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(pingScale, {
            toValue: 0.85,
            duration: 0,
            useNativeDriver: true,
          }),
        ]),
        Animated.sequence([
          Animated.timing(pingOpacity, {
            toValue: 0,
            duration: 1800,
            easing: Easing.out(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(pingOpacity, {
            toValue: 0.55,
            duration: 0,
            useNativeDriver: true,
          }),
        ]),
      ])
    );

    const makeBounce = (val: Animated.Value, delay: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(val, {
            toValue: -6,
            duration: 320,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(val, {
            toValue: 0,
            duration: 320,
            easing: Easing.in(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.delay(Math.max(0, 480 - delay)),
        ])
      );

    const bounce1 = makeBounce(dot1, 0);
    const bounce2 = makeBounce(dot2, 160);
    const bounce3 = makeBounce(dot3, 320);

    spinLoop.start();
    pingLoop.start();
    bounce1.start();
    bounce2.start();
    bounce3.start();

    return () => {
      spinLoop.stop();
      pingLoop.stop();
      bounce1.stop();
      bounce2.stop();
      bounce3.stop();
    };
  }, [dot1, dot2, dot3, pingOpacity, pingScale, spinValue]);

  const rotate = spinValue.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <LinearGradient colors={['#FDF8F2', '#F7EDE4']} style={styles.splashRoot}>
      <View
        style={styles.splashContent}
        accessibilityRole="progressbar"
        accessibilityLabel="Carregando PetMood"
      >
        <View style={styles.emblemStack}>
          <Animated.View
            style={[
              styles.pingRing,
              {
                opacity: pingOpacity,
                transform: [{ scale: pingScale }],
              },
            ]}
          />
          <View style={styles.haloRing} />
          <View style={styles.emblemCircle}>
            <Animated.View style={{ transform: [{ rotate }] }}>
              <PawLogoIcon size={44} color="#FFFFFF" />
            </Animated.View>
          </View>
        </View>

        <View style={styles.titleBlock}>
          <Text style={styles.brandTitle}>PetMood</Text>
          <Text style={styles.brandSubtitle}>
            Cuidando com carinho do seu pet
          </Text>
        </View>

        <View style={styles.dotsSection}>
          <View style={styles.dotsRow}>
            <Animated.View
              style={[
                styles.dot,
                styles.dot1,
                { transform: [{ translateY: dot1 }] },
              ]}
            />
            <Animated.View
              style={[
                styles.dot,
                styles.dot2,
                { transform: [{ translateY: dot2 }] },
              ]}
            />
            <Animated.View
              style={[
                styles.dot,
                styles.dot3,
                { transform: [{ translateY: dot3 }] },
              ]}
            />
          </View>
          <Text style={styles.loadingLabel}>Carregando PetMood...</Text>
        </View>
      </View>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  serverOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  serverLogoWrap: {
    width: 72,
    height: 72,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#D96B08',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.7,
    shadowRadius: 14,
    elevation: 10,
  },
  splashRoot: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  splashContent: {
    alignItems: 'center',
    gap: 20,
  },
  emblemStack: {
    width: 112,
    height: 112,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pingRing: {
    position: 'absolute',
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: 'rgba(217, 107, 8, 0.22)',
  },
  haloRing: {
    position: 'absolute',
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: 'rgba(255, 230, 204, 0.85)',
    borderWidth: 1,
    borderColor: '#F0DFCE',
  },
  emblemCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#D96B08',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#D96B08',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.34,
    shadowRadius: 18,
    elevation: 10,
  },
  titleBlock: {
    alignItems: 'center',
    gap: 4,
  },
  brandTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#8A4505',
    letterSpacing: -0.4,
  },
  brandSubtitle: {
    fontSize: 13.5,
    fontWeight: '500',
    color: '#B8651B',
  },
  dotsSection: {
    alignItems: 'center',
    gap: 10,
    paddingTop: 4,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 18,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  dot1: {
    backgroundColor: '#D96B08',
  },
  dot2: {
    backgroundColor: '#E58A35',
  },
  dot3: {
    backgroundColor: '#F2AE6B',
  },
  loadingLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    color: 'rgba(138, 69, 5, 0.8)',
  },
});
