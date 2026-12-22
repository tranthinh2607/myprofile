"use client";

import React from "react";
import { Node, mergeAttributes } from "@tiptap/core";
import { NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from "@tiptap/react";
import { Trash2 } from "lucide-react";
import { ProductCardBlock } from "@/components/blog/ProductCardBlock";

function ProductCardNodeView({ node, deleteNode, selected }: NodeViewProps) {
  const attrs = node.attrs;

  return (
    <NodeViewWrapper
      className={`relative group my-4 ${selected ? "ring-2 ring-emerald-500 rounded-2xl" : ""}`}
      contentEditable={false}
    >
      <div className="pointer-events-none select-none">
        <ProductCardBlock
          title={attrs.title}
          description={attrs.description}
          version={attrs.version}
          fileUrl={attrs.fileUrl}
          fileName={attrs.fileName}
          fileSize={attrs.fileSize}
          demoUrl={attrs.demoUrl}
          githubUrl={attrs.githubUrl}
          buttonLabel={attrs.buttonLabel}
          kind={attrs.kind}
        />
      </div>

      <button
        type="button"
        onClick={deleteNode}
        className="absolute top-3 right-3 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-950/90 hover:bg-red-900 border border-red-700/70 text-red-300 text-[11px] font-mono opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer shadow-lg"
        title="Xóa thẻ sản phẩm này"
      >
        <Trash2 className="w-3.5 h-3.5" />
        <span>Xóa</span>
      </button>
    </NodeViewWrapper>
  );
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    productCard: {
      insertProductCard: (attrs: {
        title: string;
        description?: string;
        version?: string;
        fileUrl?: string;
        fileName?: string;
        fileSize?: string;
        demoUrl?: string;
        githubUrl?: string;
        buttonLabel?: string;
        kind?: "download" | "project";
      }) => ReturnType;
    };
  }
}

export const ProductCardExtension = Node.create({
  name: "productCard",
  group: "block",
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      title: {
        default: "",
        parseHTML: (el) => el.getAttribute("data-title") || "",
        renderHTML: (attrs) => (attrs.title ? { "data-title": attrs.title } : {}),
      },
      description: {
        default: "",
        parseHTML: (el) => el.getAttribute("data-description") || "",
        renderHTML: (attrs) => (attrs.description ? { "data-description": attrs.description } : {}),
      },
      version: {
        default: "",
        parseHTML: (el) => el.getAttribute("data-version") || "",
        renderHTML: (attrs) => (attrs.version ? { "data-version": attrs.version } : {}),
      },
      fileUrl: {
        default: "",
        parseHTML: (el) => el.getAttribute("data-file-url") || "",
        renderHTML: (attrs) => (attrs.fileUrl ? { "data-file-url": attrs.fileUrl } : {}),
      },
      fileName: {
        default: "",
        parseHTML: (el) => el.getAttribute("data-file-name") || "",
        renderHTML: (attrs) => (attrs.fileName ? { "data-file-name": attrs.fileName } : {}),
      },
      fileSize: {
        default: "",
        parseHTML: (el) => el.getAttribute("data-file-size") || "",
        renderHTML: (attrs) => (attrs.fileSize ? { "data-file-size": attrs.fileSize } : {}),
      },
      demoUrl: {
        default: "",
        parseHTML: (el) => el.getAttribute("data-demo-url") || "",
        renderHTML: (attrs) => (attrs.demoUrl ? { "data-demo-url": attrs.demoUrl } : {}),
      },
      githubUrl: {
        default: "",
        parseHTML: (el) => el.getAttribute("data-github-url") || "",
        renderHTML: (attrs) => (attrs.githubUrl ? { "data-github-url": attrs.githubUrl } : {}),
      },
      buttonLabel: {
        default: "",
        parseHTML: (el) => el.getAttribute("data-button-label") || "",
        renderHTML: (attrs) => (attrs.buttonLabel ? { "data-button-label": attrs.buttonLabel } : {}),
      },
      kind: {
        default: "download",
        parseHTML: (el) => el.getAttribute("data-kind") || "download",
        renderHTML: (attrs) => ({ "data-kind": attrs.kind || "download" }),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-product-card="true"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(HTMLAttributes, { "data-product-card": "true" }),
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(ProductCardNodeView);
  },

  addCommands() {
    return {
      insertProductCard:
        (attrs) =>
        ({ commands }) => {
          return commands.insertContent({
            type: this.name,
            attrs,
          });
        },
    };
  },
});
