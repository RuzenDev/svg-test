import { Asset } from "expo-asset";
import Constants from "expo-constants";
import * as FileSystem from "expo-file-system/legacy";
import * as Print from "expo-print";
import { useEffect, useState } from "react";
import { Button, StyleSheet, View } from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { SvgXml } from "react-native-svg";

const svgDir = FileSystem.documentDirectory + "svg/";

export default function HomeScreen() {
  const [value, setValue] = useState("");
  const insets = useSafeAreaInsets();

  // Checks if gif directory exists. If not, creates it
  async function ensureDirExists() {
    const dirInfo = await FileSystem.getInfoAsync(svgDir);
    if (!dirInfo.exists) {
      console.log("Gif directory doesn't exist, creating…");
      await FileSystem.makeDirectoryAsync(svgDir, { intermediates: true });
    }
  }

  const getFile = async () => {
    try {
      // if (!FileSystem.documentDirectory) {
      //   return;
      // }

      await ensureDirExists();
      // const dirInfo: any = await FileSystem.readAsStringAsync(
      //   FileSystem.documentDirectory + "/svg" + "/test.svg",
      //   {
      //     encoding: "utf8",
      //   },
      // );

      const asset = Asset.fromModule(require("../../assets/svg/test.svg"));
      await asset.downloadAsync();

      console.log(asset);

      const dirInfo = await FileSystem.readAsStringAsync(asset.localUri!, {
        encoding: "utf8",
      });

      // Replace HTML entities with actual characters
      // Replace BOTH decimal AND hexadecimal HTML entities
      let svgContent = dirInfo
        .replace(/&#(\d+);/g, (match, dec) =>
          String.fromCharCode(parseInt(dec, 10)),
        )
        .replace(/&#x([0-9a-fA-F]+);/g, (match, hex) =>
          String.fromCharCode(parseInt(hex, 16)),
        );

      svgContent = await injectImageHrefs(svgContent);

      svgContent = await wrapSvgText(svgContent);

      setValue(svgContent);
      return;
    } catch (error) {
      console.error(error);
    }
  };

  useEffect(() => {
    getFile();
  }, []);

  const injectImageHrefs = async (svgContent: string): Promise<string> => {
    // Map of data-name -> require()
    // Add all your images here
    const assetMap: Record<string, any> = {
      "logo.png": require("../../assets/images/image1.png"),
    };

    let result = svgContent;

    for (const [name, module] of Object.entries(assetMap)) {
      // Load and download the asset
      const asset = Asset.fromModule(module);
      await asset.downloadAsync();

      // Read as base64
      const base64 = await FileSystem.readAsStringAsync(asset.localUri!, {
        encoding: FileSystem.EncodingType.Base64,
      });

      const mimeType = name.endsWith(".png") ? "image/png" : "image/jpeg";
      const dataUri = `data:${mimeType};base64,${base64}`;

      // Inject into matching <image> tag by data-name
      result = result.replace(
        new RegExp(
          `(<image[^>]*data-name="${name}"[^>]*)(xlink:href|href)="[^"]*"`,
          "gi",
        ),
        `$1href="${dataUri}"`,
      );
    }

    return result;
  };

  function wrapSvgText(svg: string, maxChars: number = 25): string {
    return svg.replace(
      /(<text[^>]*>)<tspan([^>]*)>([\s\S]*?)<\/tspan><\/text>/gi,
      (match, textTag, tspanAttrs, content) => {
        if (content.length <= maxChars) return match;

        // Extract x and y from tspan
        const x = tspanAttrs.match(/x="([^"]+)"/)?.[1] ?? "0";
        const y = tspanAttrs.match(/y="([^"]+)"/)?.[1] ?? "0";
        const fontSize = textTag.match(/font-size="([^"]+)"/)?.[1] ?? "15";
        const lineHeight = parseFloat(fontSize) * 1.4;

        // Split into chunks
        const chunks: string[] = [];
        for (let i = 0; i < content.length; i += maxChars) {
          chunks.push(content.slice(i, i + maxChars));
        }

        // Build tspans, each on a new line
        const tspans = chunks
          .map((chunk, i) => {
            const dy = i === 0 ? y : lineHeight;
            const attr = i === 0 ? `x="${x}" y="${dy}"` : `x="${x}" dy="${dy}"`;
            return `<tspan${tspanAttrs.replace(/x="[^"]*"/, "").replace(/y="[^"]*"/, "")} ${attr}>${chunk}</tspan>`;
          })
          .join("");

        return `${textTag}${tspans}</text>`;
      },
    );
  }
  const onPrint = async () => {
    const html = buildHtmlForPrint(value, 379);

    await Print.printAsync({ html });
  };

  // shared function to process text for both display and print
  function buildHtmlForPrint(
    svgContent: string,
    textBoxWidth: number,
    maxFontSize: number = 15,
  ): string {
    // Extract text elements and replace with foreignObject in SVG
    const processedSvg = svgContent.replace(
      /<text([^>]*)id="([^"]+)"([^>]*)>([\s\S]*?)<\/text>/gi,
      (match, before, id, after, inner) => {
        const textAttrs = before + after;

        // Get x, y from tspan
        const tspan = inner.match(/<tspan([^>]*)>([\s\S]*?)<\/tspan>/i);
        const tspanAttrs = tspan?.[1] ?? "";
        const content = tspan?.[2] ?? "";

        const x = parseFloat(tspanAttrs.match(/x="([^"]+)"/)?.[1] ?? "0");
        const y = parseFloat(tspanAttrs.match(/y="([^"]+)"/)?.[1] ?? "0");
        const fontSize = parseFloat(
          textAttrs.match(/font-size="([^"]+)"/)?.[1] ?? "14",
        );
        const fontFamily =
          textAttrs.match(/font-family="([^"]+)"/)?.[1] ?? "Inter";
        const fill = textAttrs.match(/fill="([^"]+)"/)?.[1] ?? "black";
        const letterSpacing =
          textAttrs.match(/letter-spacing="([^"]+)"/)?.[1] ?? "0";
        const lineHeight = fontSize * 1.2;
        const topY = y - fontSize;

        return `
    <foreignObject x="${x}" y="${topY}" width="${textBoxWidth}">
      <div xmlns="http://www.w3.org/1999/xhtml" style="
        font-family: ${fontFamily};
        font-size: ${fontSize}px;
        line-height: ${lineHeight}px;
        letter-spacing: ${letterSpacing};
        color: ${fill};
        width: 100%;
        word-break: break-all;
        white-space: pre-wrap;
        overflow: visible;
      ">${content}</div>
    </foreignObject>
  `;
      },
    );

    return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="UTF-8"/>
        <style>
          * { margin: 0; padding: 0; }
          body { display: flex; justify-content: center; }
          svg { width: 100%; }
        </style>
      </head>
      <body>${processedSvg}</body>
    </html>
  `;
  }

  return (
    <SafeAreaView style={{ flex: 1 }}>
      {value && <SvgXml xml={value} width="100%" height="100%" />}
      <View
        style={{
          position: "absolute",
          bottom: 10,
          right: 10,
          backgroundColor: "red",
          borderRadius: 50,
          height: 100,
          width: 100,
          justifyContent: "center",
        }}
      >
        <Button title="Print" color="white" onPress={onPrint} />
      </View>
      {/* {value && (
        <WebView
          style={styles.container}
          originWhitelist={["*"]}
          source={{ html: value }}
        />
      )} */}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    marginTop: Constants.statusBarHeight,
  },
});
