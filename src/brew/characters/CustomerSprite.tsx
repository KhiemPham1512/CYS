// Hình khách: ảnh chó/mèo thật đã tách nền + nón quán tự vẽ + tay cầm đồ + hình dán theo tâm trạng.
// Chuyển động: nảy khi tới, rung khi giận, phóng to khi ngơ ngác, nghiêng đầu khi sốt ruột; giảm chuyển động thì đứng yên.
import { memo, useEffect, useRef } from "react";
import { Animated, Easing, Image, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { useTheme } from "../../theme/ThemeContext";
import { Text } from "../../ui/Text";
import { loopNativeDriver, useReduceMotion } from "../../ui/motion";
import type { Mood } from "../engine/types";
import {
  CHARACTER_IMAGES,
  type ExtraName,
  type HatKind,
  type PropName,
} from "./images";
import { ROSTER } from "./roster";
import { hatBox, propFor, stickerFor, type StickerName } from "./sprite";

const EMOJI: Record<StickerName | PropName | ExtraName | "hand", number> = {
  anger: require("../../../assets/brew/characters/emoji/anger.webp"),
  crying: require("../../../assets/brew/characters/emoji/crying.webp"),
  sparkles: require("../../../assets/brew/characters/emoji/sparkles.webp"),
  question: require("../../../assets/brew/characters/emoji/question.webp"),
  sweat: require("../../../assets/brew/characters/emoji/sweat.webp"),
  hand: require("../../../assets/brew/characters/emoji/hand.webp"),
  purse: require("../../../assets/brew/characters/emoji/purse.webp"),
  money: require("../../../assets/brew/characters/emoji/money.webp"),
  phone: require("../../../assets/brew/characters/emoji/phone.webp"),
  banana: require("../../../assets/brew/characters/emoji/banana.webp"),
  mic: require("../../../assets/brew/characters/emoji/mic.webp"),
  card: require("../../../assets/brew/characters/emoji/card.webp"),
  fish: require("../../../assets/brew/characters/emoji/fish.webp"),
  glasses: require("../../../assets/brew/characters/emoji/glasses.webp"),
  sunglasses: require("../../../assets/brew/characters/emoji/sunglasses.webp"),
  necktie: require("../../../assets/brew/characters/emoji/necktie.webp"),
  heart: require("../../../assets/brew/characters/emoji/heart.webp"),
};

/** Nón vẽ tay, khung 100×60: nón lưỡi trai của quán (màu theo chủ đề), mũ len, nón quai thao. */
function Hat({
  kind,
  width,
  color,
  light,
}: {
  kind: HatKind;
  width: number;
  color: string;
  light: string;
}) {
  return (
    <Svg width={width} height={width * 0.6} viewBox="0 0 100 60">
      {kind === "beanie" ? (
        <>
          <Path d="M14 46 C14 4 86 4 86 46 Z" fill="#D9A23A" />
          <Path d="M10 40 H90 V54 H10 Z" fill="#B5832A" />
          {[22, 34, 46, 58, 70, 82].map((x) => (
            <Path key={x} d={`M${x} 41 V53`} stroke="#E8B95A" strokeWidth={3} />
          ))}
          <Circle cx={50} cy={8} r={7} fill="#E8B95A" />
        </>
      ) : kind === "quaithao" ? (
        <>
          <Path
            d="M2 40 Q50 18 98 40 Q50 62 2 40 Z"
            fill="#E6D3A0"
            stroke="#B89A5E"
            strokeWidth={2}
          />
          <Path d="M30 36 Q50 26 70 36 Q50 44 30 36 Z" fill="#D8C08A" />
          {[10, 22, 34, 46, 58, 70, 82, 92].map((x) => (
            <Path
              key={x}
              d={`M${x} ${x < 50 ? 44 + x / 10 : 54 - (x - 50) / 10} v6`}
              stroke="#9C7A3C"
              strokeWidth={2}
            />
          ))}
          <Path
            d="M24 44 Q50 52 76 44"
            stroke="#C0392B"
            strokeWidth={3}
            fill="none"
          />
        </>
      ) : (
        <>
          <Path d="M12 44 C12 6 88 6 88 44 Z" fill={color} />
          <Path
            d="M50 9 L50 44"
            stroke={light}
            strokeOpacity={0.35}
            strokeWidth={2}
          />
          <Path d="M4 46 Q50 34 96 46 Q50 66 4 46 Z" fill={color} />
          <Path
            d="M8 46 Q50 37 92 46"
            stroke={light}
            strokeOpacity={0.45}
            strokeWidth={2}
            fill="none"
          />
          <Circle cx={50} cy={9} r={4} fill={light} />
        </>
      )}
    </Svg>
  );
}

function CustomerSpriteImpl({
  characterId,
  mood,
  size = 96,
}: {
  characterId: string;
  mood: Mood;
  size?: number;
}) {
  const { palette } = useTheme();
  const reduce = useReduceMotion();
  const enter = useRef(new Animated.Value(reduce ? 1 : 0)).current;
  const shake = useRef(new Animated.Value(0)).current;
  const grow = useRef(new Animated.Value(1)).current;
  const tilt = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (reduce) {
      enter.setValue(1);
      return;
    }
    Animated.spring(enter, {
      toValue: 1,
      friction: 4,
      tension: 70,
      useNativeDriver: true,
    }).start();
  }, [enter, reduce]);

  useEffect(() => {
    shake.setValue(0);
    tilt.setValue(0);
    if (reduce) {
      grow.setValue(1);
      pop.setValue(1);
      return;
    }
    pop.setValue(0);
    Animated.spring(pop, {
      toValue: 1,
      friction: 5,
      useNativeDriver: true,
    }).start();
    Animated.spring(grow, {
      toValue: mood === "huh" ? 1.15 : 1,
      friction: 4,
      useNativeDriver: true,
    }).start();
    let loop: Animated.CompositeAnimation | null = null;
    const swing = (v: Animated.Value, ms: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(v, {
            toValue: 1,
            duration: ms,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: loopNativeDriver,
          }),
          Animated.timing(v, {
            toValue: -1,
            duration: ms * 2,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: loopNativeDriver,
          }),
          Animated.timing(v, {
            toValue: 0,
            duration: ms,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: loopNativeDriver,
          }),
        ])
      );
    if (mood === "angry") loop = swing(shake, 45);
    if (mood === "impatient") loop = swing(tilt, 420);
    loop?.start();
    return () => loop?.stop();
  }, [mood, reduce, shake, tilt, grow, pop]);

  const img = CHARACTER_IMAGES[characterId];
  const character = ROSTER.find((c) => c.id === characterId);
  const sticker = stickerFor(mood);
  const hatKind = img?.hat ?? "cap";
  const hat = img && hatKind !== "none" ? hatBox(img.head, size) : null;
  const hatScale = hatKind === "quaithao" ? 1.6 : 1; // nón quai thao rộng vành hơn đầu
  const hand = size * 0.36;

  return (
    <View
      style={{ width: size, height: size }}
      accessibilityRole="image"
      accessibilityLabel={character?.name ?? characterId}
    >
      <Animated.View
        style={{
          width: size,
          height: size,
          opacity: enter,
          transform: [
            {
              translateY: enter.interpolate({
                inputRange: [0, 1],
                outputRange: [size * 0.35, 0],
              }),
            },
            {
              translateX: shake.interpolate({
                inputRange: [-1, 1],
                outputRange: [-size * 0.04, size * 0.04],
              }),
            },
            {
              rotate: tilt.interpolate({
                inputRange: [-1, 1],
                outputRange: ["-7deg", "7deg"],
              }),
            },
            { scale: grow },
          ],
        }}
      >
        {img ? (
          <Image
            source={img.src}
            style={{ width: size, height: size }}
            resizeMode="contain"
          />
        ) : (
          <View
            style={{
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundColor: palette.accentSoft,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text style={{ fontSize: size * 0.3, color: palette.accentDeep }}>
              {(character?.name ?? characterId).slice(0, 1)}
            </Text>
          </View>
        )}
        {img?.extras?.map((x, n) => (
          <Image
            key={n}
            source={EMOJI[x.e]}
            style={{
              position: "absolute",
              left: (x.x - x.w / 2) * size,
              top: (x.y - x.w / 2) * size,
              width: x.w * size,
              height: x.w * size,
              transform: [{ rotate: `${x.r ?? 0}deg` }],
            }}
          />
        ))}
        {hat && (
          <View
            style={{
              position: "absolute",
              left: hat.left - (hat.width * (hatScale - 1)) / 2,
              top: hat.top - hat.height * (hatScale - 1) * 0.5,
              transform: [{ rotate: `${hat.tilt}deg` }],
            }}
          >
            <Hat
              kind={hatKind}
              width={hat.width * hatScale}
              color={palette.accentDeep}
              light={palette.surface}
            />
          </View>
        )}
        <View
          style={{
            position: "absolute",
            left: size * 0.02,
            bottom: 0,
            width: hand,
            height: hand,
          }}
        >
          <Image
            source={EMOJI[propFor(characterId, img?.prop)]}
            style={{
              position: "absolute",
              left: hand * 0.18,
              top: -hand * 0.12,
              width: hand * 0.64,
              height: hand * 0.64,
            }}
          />
          <Image source={EMOJI.hand} style={{ width: hand, height: hand }} />
        </View>
      </Animated.View>
      {sticker && (
        <Animated.Image
          source={EMOJI[sticker]}
          style={{
            position: "absolute",
            right: 0,
            top: 0,
            width: size * 0.3,
            height: size * 0.3,
            transform: [{ scale: pop }],
          }}
        />
      )}
    </View>
  );
}

export const CustomerSprite = memo(CustomerSpriteImpl);
