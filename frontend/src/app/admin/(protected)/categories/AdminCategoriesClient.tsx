"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
  createAdminCategory,
  deleteAdminCategory,
  getAdminCategories,
  updateAdminCategory,
  updateAdminCategoryStatus,
  type AdminCategoryDTO,
  type AdminListCategoriesQuery,
  type AdminListCategoriesResponse,
  type AdminUpdateCategoryRequest,
} from "@/lib/admin-api";
import { ApiClientError } from "@/lib/api";
import { cn } from "@/lib/utils";

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DEFAULT_LIMIT = 20;

const categoryFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name must be 100 characters or fewer"),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(2, "Slug must be at least 2 characters")
    .max(120, "Slug must be 120 characters or fewer")
    .regex(
      SLUG_REGEX,
      "Slug must contain only lowercase letters, numbers, and hyphens"
    ),
  description: z
    .string()
    .trim()
    .max(1000, "Description must be 1000 characters or fewer"),
  image: z
    .string()
    .trim()
    .url("Must be a valid image URL")
    .refine(
      (val) => val.startsWith("http://") || val.startsWith("https://"),
      "Image URL must use http:// or https://"
    ),
  displayOrder: z
    .number({ message: "Display order must be a number" })
    .int("Display order must be a whole number")
    .min(0, "Display order cannot be negative")
    .max(10000, "Display order cannot exceed 10000"),
  isFeatured: z.boolean(),
  isActive: z.boolean(),
  children: z
    .array(
      z.object({
        name: z
          .string()
          .trim()
          .min(1, "Child name is required")
          .max(80, "Child name must be 80 characters or fewer"),
        slug: z
          .string()
          .trim()
          .toLowerCase()
          .min(2, "Child slug must be at least 2 characters")
          .max(120, "Child slug must be 120 characters or fewer")
          .regex(
            SLUG_REGEX,
            "Slug must contain only lowercase letters, numbers, and hyphens"
          ),
        description: z
          .string()
          .trim()
          .max(500, "Child description must be 500 characters or fewer"),
      })
    )
    .max(30, "A maximum of 30 child categories is allowed"),
});

type CategoryFormValues = z.infer<typeof categoryFormSchema>;

const EMPTY_FORM_VALUES: CategoryFormValues = {
  name: "",
  slug: "",
  description: "",
  image: "",
  displayOrder: 0,
  isFeatured: false,
  isActive: true,
  children: [],
};

function toFormValues(cat: AdminCategoryDTO): CategoryFormValues {
  return {
    name: cat.name,
    slug: cat.slug,
    description: cat.description ?? "",
    image: cat.image,
    displayOrder: cat.displayOrder,
    isFeatured: cat.isFeatured,
    isActive: cat.isActive,
    children: (cat.children ?? []).map((c) => ({
      name: c.name,
      slug: c.slug,
      description: c.description ?? "",
    })),
  };
}

export function AdminCategoriesClient() {
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<"" | "true" | "false">("");
  const [appliedQuery, setAppliedQuery] = useState<AdminListCategoriesQuery>({
    page: 1,
    limit: DEFAULT_LIMIT,
  });

  const [data, setData] = useState<AdminListCategoriesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);

  // Form / mutation state
  const [formMode, setFormMode] = useState<"closed" | "create" | "edit">("closed");
  const [editingCategory, setEditingCategory] = useState<AdminCategoryDTO | null>(
    null
  );
  const [actionFeedback, setActionFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const [statusBusyId, setStatusBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const requestSeqRef = useRef(0);

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CategoryFormValues>({
    resolver: zodResolver(categoryFormSchema),
    defaultValues: EMPTY_FORM_VALUES,
  });

  const {
    fields: childFields,
    append: appendChild,
    remove: removeChild,
  } = useFieldArray({ control, name: "children" });

  const fetchCategories = useCallback(async (query: AdminListCategoriesQuery) => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    const seq = ++requestSeqRef.current;

    try {
      const response = await getAdminCategories(query, controller.signal);
      if (controller.signal.aborted || seq !== requestSeqRef.current) return;
      setData(response);
      setApiError(null);
    } catch (err) {
      if (controller.signal.aborted || seq !== requestSeqRef.current) return;
      setApiError(
        err instanceof ApiClientError
          ? err.message
          : "Unable to load categories. Please try again."
      );
    } finally {
      if (!controller.signal.aborted && seq === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    async function init() {
      await fetchCategories({ page: 1, limit: DEFAULT_LIMIT });
    }
    void init();
    return () => {
      abortControllerRef.current?.abort();
    };
  }, [fetchCategories]);

  const handleApplyFilters = (e: React.FormEvent) => {
    e.preventDefault();
    const nextQuery: AdminListCategoriesQuery = {
      ...(searchQuery.trim() ? { q: searchQuery.trim() } : {}),
      ...(activeFilter !== "" ? { isActive: activeFilter === "true" } : {}),
      page: 1,
      limit: DEFAULT_LIMIT,
    };
    setAppliedQuery(nextQuery);
    setLoading(true);
    setApiError(null);
    void fetchCategories(nextQuery);
  };

  const handleResetFilters = () => {
    setSearchQuery("");
    setActiveFilter("");
    const resetQuery: AdminListCategoriesQuery = {
      page: 1,
      limit: DEFAULT_LIMIT,
    };
    setAppliedQuery(resetQuery);
    setLoading(true);
    setApiError(null);
    void fetchCategories(resetQuery);
  };

  const handlePageChange = (nextPage: number) => {
    const nextQuery: AdminListCategoriesQuery = {
      ...appliedQuery,
      page: nextPage,
    };
    setAppliedQuery(nextQuery);
    setLoading(true);
    setApiError(null);
    void fetchCategories(nextQuery);
  };

  const handleRetry = () => {
    setLoading(true);
    setApiError(null);
    void fetchCategories(appliedQuery);
  };

  const openCreateForm = () => {
    setActionFeedback(null);
    setEditingCategory(null);
    reset(EMPTY_FORM_VALUES);
    setFormMode("create");
  };

  const openEditForm = (cat: AdminCategoryDTO) => {
    setActionFeedback(null);
    setEditingCategory(cat);
    reset(toFormValues(cat));
    setFormMode("edit");
  };

  const closeForm = () => {
    setFormMode("closed");
    setEditingCategory(null);
    reset(EMPTY_FORM_VALUES);
  };

  const onSubmitForm = async (values: CategoryFormValues) => {
    setActionFeedback(null);

    const normalizedChildren = values.children.map((c) => ({
      name: c.name,
      slug: c.slug,
      ...(c.description ? { description: c.description } : {}),
    }));

    try {
      if (formMode === "create") {
        await createAdminCategory({
          name: values.name,
          slug: values.slug,
          description: values.description,
          image: values.image,
          displayOrder: values.displayOrder,
          isFeatured: values.isFeatured,
          isActive: values.isActive,
          children: normalizedChildren,
        });
        closeForm();
        setActionFeedback({
          type: "success",
          message: `Category "${values.name}" created.`,
        });
        await fetchCategories(appliedQuery);
      } else if (formMode === "edit" && editingCategory) {
        const payload: AdminUpdateCategoryRequest = {};
        if (values.name !== editingCategory.name) payload.name = values.name;
        if (values.slug !== editingCategory.slug) payload.slug = values.slug;
        if (values.description !== (editingCategory.description ?? "")) {
          payload.description = values.description;
        }
        if (values.image !== editingCategory.image) payload.image = values.image;
        if (values.displayOrder !== editingCategory.displayOrder) {
          payload.displayOrder = values.displayOrder;
        }
        if (values.isFeatured !== editingCategory.isFeatured) {
          payload.isFeatured = values.isFeatured;
        }

        const existingChildren = (editingCategory.children ?? []).map((c) => ({
          name: c.name,
          slug: c.slug,
          ...(c.description ? { description: c.description } : {}),
        }));
        if (
          JSON.stringify(normalizedChildren) !== JSON.stringify(existingChildren)
        ) {
          payload.children = normalizedChildren;
        }

        if (Object.keys(payload).length === 0) {
          setActionFeedback({
            type: "error",
            message: "No changes detected to save.",
          });
          return;
        }

        await updateAdminCategory(editingCategory.id, payload);
        closeForm();
        setActionFeedback({
          type: "success",
          message: `Category "${values.name}" updated.`,
        });
        await fetchCategories(appliedQuery);
      }
    } catch (err) {
      setActionFeedback({
        type: "error",
        message:
          err instanceof ApiClientError
            ? err.message
            : "Unable to save category. Please retry.",
      });
    }
  };

  const handleToggleStatus = async (cat: AdminCategoryDTO) => {
    setStatusBusyId(cat.id);
    setActionFeedback(null);

    try {
      await updateAdminCategoryStatus(cat.id, !cat.isActive);
      setActionFeedback({
        type: "success",
        message: `Category "${cat.name}" ${
          !cat.isActive ? "activated" : "deactivated"
        }.`,
      });
      await fetchCategories(appliedQuery);
    } catch (err) {
      setActionFeedback({
        type: "error",
        message:
          err instanceof ApiClientError
            ? err.message
            : "Unable to update category status.",
      });
    } finally {
      setStatusBusyId(null);
    }
  };

  const handleDelete = async (cat: AdminCategoryDTO) => {
    setDeletingId(cat.id);
    setActionFeedback(null);

    try {
      await deleteAdminCategory(cat.id);
      setConfirmDeleteId(null);
      setActionFeedback({
        type: "success",
        message: `Category "${cat.name}" deleted.`,
      });
      await fetchCategories(appliedQuery);
    } catch (err) {
      setConfirmDeleteId(null);
      setActionFeedback({
        type: "error",
        message:
          err instanceof ApiClientError
            ? err.message
            : "Unable to delete category.",
      });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-secondary font-medium mb-1">
            Catalog Organization
          </p>
          <h2 className="font-heading text-2xl sm:text-3xl text-primary">
            Categories
          </h2>
          <p className="mt-1 text-sm text-text-muted">
            Create, edit, activate, or remove catalog categories.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={openCreateForm}
            leftIcon={<Plus className="w-3.5 h-3.5" aria-hidden="true" />}
          >
            New Category
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleRetry}
            disabled={loading}
            leftIcon={
              <RefreshCw
                className={cn("w-3.5 h-3.5", loading && "animate-spin")}
                aria-hidden="true"
              />
            }
          >
            Refresh
          </Button>
        </div>
      </div>

      {actionFeedback && (
        <div
          role="alert"
          className={cn(
            "flex items-start gap-2.5 p-4 text-sm rounded-[var(--radius-input)] border",
            actionFeedback.type === "success"
              ? "text-success bg-success/10 border-success/25"
              : "text-error bg-error/5 border-error/25"
          )}
        >
          {actionFeedback.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          )}
          <span>{actionFeedback.message}</span>
        </div>
      )}

      {/* Create / Edit Form Panel */}
      {formMode !== "closed" && (
        <section
          aria-labelledby="category-form-heading"
          className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-card)] p-6 space-y-5"
        >
          <div className="flex items-center justify-between pb-3 border-b border-border-subtle">
            <h3
              id="category-form-heading"
              className="font-heading text-xl text-primary"
            >
              {formMode === "create"
                ? "Create Category"
                : `Edit Category: ${editingCategory?.name ?? ""}`}
            </h3>
            <button
              type="button"
              onClick={closeForm}
              aria-label="Close category form"
              className="p-1.5 text-text-muted hover:text-primary rounded-[var(--radius-btn)]"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <form
            onSubmit={(e) => {
              void handleSubmit(onSubmitForm)(e);
            }}
            noValidate
            className="space-y-5"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="cat-name"
                  className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
                >
                  Name *
                </label>
                <input
                  id="cat-name"
                  type="text"
                  {...register("name")}
                  className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
                />
                {errors.name && (
                  <p className="mt-1 text-xs text-error">{errors.name.message}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="cat-slug"
                  className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
                >
                  Slug *
                </label>
                <input
                  id="cat-slug"
                  type="text"
                  {...register("slug")}
                  className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm font-mono text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
                />
                {errors.slug && (
                  <p className="mt-1 text-xs text-error">{errors.slug.message}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="cat-image"
                  className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
                >
                  Image URL *
                </label>
                <input
                  id="cat-image"
                  type="url"
                  {...register("image")}
                  placeholder="https://..."
                  className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
                />
                {errors.image && (
                  <p className="mt-1 text-xs text-error">{errors.image.message}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="cat-order"
                  className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
                >
                  Display Order
                </label>
                <input
                  id="cat-order"
                  type="number"
                  min={0}
                  max={10000}
                  {...register("displayOrder", { valueAsNumber: true })}
                  className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main tabular-nums focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
                />
                {errors.displayOrder && (
                  <p className="mt-1 text-xs text-error">
                    {errors.displayOrder.message}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="cat-desc"
                className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
              >
                Description
              </label>
              <textarea
                id="cat-desc"
                rows={3}
                {...register("description")}
                className="w-full p-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
              />
              {errors.description && (
                <p className="mt-1 text-xs text-error">
                  {errors.description.message}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-6 text-sm">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  {...register("isFeatured")}
                  className="w-4 h-4 accent-primary"
                />
                <span>Featured Category</span>
              </label>

              {formMode === "create" && (
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    {...register("isActive")}
                    className="w-4 h-4 accent-primary"
                  />
                  <span>Active on Creation</span>
                </label>
              )}
            </div>

            {/* Child Categories */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] uppercase tracking-widest text-text-muted font-medium">
                  Child Categories (Optional)
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => appendChild({ name: "", slug: "", description: "" })}
                  disabled={childFields.length >= 30}
                  leftIcon={<Plus className="w-3.5 h-3.5" aria-hidden="true" />}
                >
                  Add Child
                </Button>
              </div>
              {childFields.map((field, index) => (
                <div
                  key={field.id}
                  className="p-3 bg-surface-subtle/40 border border-border-subtle rounded-[var(--radius-input)] grid grid-cols-1 md:grid-cols-3 gap-3 items-start"
                >
                  <div>
                    <input
                      type="text"
                      aria-label={`Child ${index + 1} name`}
                      {...register(`children.${index}.name`)}
                      placeholder="Child name"
                      className="w-full h-9 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-xs text-text-main"
                    />
                    {errors.children?.[index]?.name && (
                      <p className="mt-1 text-xs text-error">
                        {errors.children[index]?.name?.message}
                      </p>
                    )}
                  </div>
                  <div>
                    <input
                      type="text"
                      aria-label={`Child ${index + 1} slug`}
                      {...register(`children.${index}.slug`)}
                      placeholder="child-slug"
                      className="w-full h-9 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-xs font-mono text-text-main"
                    />
                    {errors.children?.[index]?.slug && (
                      <p className="mt-1 text-xs text-error">
                        {errors.children[index]?.slug?.message}
                      </p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      aria-label={`Child ${index + 1} description`}
                      {...register(`children.${index}.description`)}
                      placeholder="Description (optional)"
                      className="flex-1 h-9 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-xs text-text-main"
                    />
                    <button
                      type="button"
                      onClick={() => removeChild(index)}
                      aria-label={`Remove child ${index + 1}`}
                      className="h-9 px-2.5 border border-border rounded-[var(--radius-input)] text-text-muted hover:text-error"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-border-subtle flex justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={closeForm}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                isLoading={isSubmitting}
              >
                {formMode === "create" ? "Create Category" : "Save Changes"}
              </Button>
            </div>
          </form>
        </section>
      )}

      {/* Search & Filter */}
      <section
        aria-label="Category filters"
        className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] p-5"
      >
        <form
          onSubmit={handleApplyFilters}
          className="flex flex-wrap items-end gap-4"
          noValidate
        >
          <div className="flex-1 min-w-[220px]">
            <label
              htmlFor="filter-cat-search"
              className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
            >
              Search (Name or Slug)
            </label>
            <div className="relative">
              <Search
                className="w-3.5 h-3.5 text-text-muted absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                id="filter-cat-search"
                type="text"
                maxLength={100}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search categories…"
                className="w-full h-10 pl-8 pr-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
              />
            </div>
          </div>

          <div className="w-44">
            <label
              htmlFor="filter-cat-active"
              className="block text-[11px] uppercase tracking-widest text-text-muted font-medium mb-1.5"
            >
              Status
            </label>
            <select
              id="filter-cat-active"
              value={activeFilter}
              onChange={(e) =>
                setActiveFilter(e.target.value as "" | "true" | "false")
              }
              className="w-full h-10 px-3 bg-surface border border-border rounded-[var(--radius-input)] text-sm text-text-main focus:outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
            >
              <option value="">All</option>
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </select>
          </div>

          <div className="flex gap-2">
            <Button type="submit" variant="primary" size="md" isLoading={loading}>
              Apply
            </Button>
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={handleResetFilters}
              disabled={loading}
            >
              Reset
            </Button>
          </div>
        </form>
      </section>

      {/* Categories List */}
      {loading && !data ? (
        <div
          className="bg-surface border border-border rounded-[var(--radius-card)] p-6 space-y-3 animate-pulse"
          aria-busy="true"
        >
          {Array.from({ length: 5 }).map((_, idx) => (
            <div key={idx} className="h-12 w-full bg-surface-subtle rounded" />
          ))}
        </div>
      ) : apiError && !data ? (
        <div
          role="alert"
          className="bg-surface border border-error/30 rounded-[var(--radius-card)] p-8 text-center max-w-lg"
        >
          <AlertCircle className="w-8 h-8 text-error mx-auto mb-3" aria-hidden="true" />
          <h3 className="font-heading text-xl text-primary mb-2">
            Failed to Load Categories
          </h3>
          <p className="text-sm text-text-muted mb-6">{apiError}</p>
          <Button type="button" variant="primary" size="md" onClick={handleRetry}>
            Retry
          </Button>
        </div>
      ) : data ? (
        <section
          aria-label="Categories list"
          className="bg-surface border border-border rounded-[var(--radius-card)] shadow-[var(--shadow-subtle)] overflow-hidden"
        >
          <div className="px-6 py-3.5 border-b border-border-subtle flex items-center justify-between text-xs text-text-muted">
            <span>
              Total categories:{" "}
              <strong className="text-primary font-medium tabular-nums">
                {data.pagination.total}
              </strong>
            </span>
            <span className="tabular-nums">
              Page {data.pagination.page} of {data.pagination.totalPages}
            </span>
          </div>

          {data.items.length === 0 ? (
            <div className="p-10 text-center text-sm text-text-muted">
              No categories found.
            </div>
          ) : (
            <>
              <div className="hidden lg:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-border-subtle bg-surface-subtle/40 text-[11px] uppercase tracking-widest text-text-muted">
                      <th scope="col" className="py-3 px-6 font-medium">
                        Category
                      </th>
                      <th scope="col" className="py-3 px-4 font-medium">
                        Order
                      </th>
                      <th scope="col" className="py-3 px-4 font-medium">
                        Featured
                      </th>
                      <th scope="col" className="py-3 px-4 font-medium">
                        Status
                      </th>
                      <th scope="col" className="py-3 px-4 font-medium text-right">
                        Products
                      </th>
                      <th scope="col" className="py-3 px-4 font-medium">
                        Children
                      </th>
                      <th scope="col" className="py-3 px-6 font-medium text-right">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle text-sm">
                    {data.items.map((cat) => (
                      <tr key={cat.id} className="hover:bg-surface-subtle/30">
                        <td className="py-3.5 px-6">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-[var(--radius-input)] border border-border-subtle overflow-hidden relative shrink-0 bg-surface-subtle">
                              <Image
                                src={cat.image}
                                alt={cat.name}
                                fill
                                unoptimized
                                className="object-cover"
                              />
                            </div>
                            <div className="min-w-0">
                              <p className="font-medium text-primary">{cat.name}</p>
                              <p className="text-xs font-mono text-text-muted">
                                {cat.slug}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 tabular-nums text-text-main">
                          {cat.displayOrder}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-text-main">
                          {cat.isFeatured ? "Yes" : "No"}
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={cn(
                              "inline-flex items-center px-2.5 py-0.5 text-xs font-medium border rounded-[var(--radius-badge)]",
                              cat.isActive
                                ? "bg-success/10 text-success border-success/25"
                                : "bg-surface-subtle text-text-muted border-border"
                            )}
                          >
                            {cat.isActive ? "Active" : "Inactive"}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right font-medium text-primary tabular-nums">
                          {cat.itemCount}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-text-muted">
                          {cat.children.length > 0
                            ? `${cat.children.length} (${cat.children
                                .map((c) => c.name)
                                .join(", ")})`
                            : "—"}
                        </td>
                        <td className="py-3.5 px-6 text-right whitespace-nowrap">
                          {confirmDeleteId === cat.id ? (
                            <div className="inline-flex items-center gap-2">
                              <span className="text-xs text-error">
                                Delete?
                              </span>
                              <Button
                                type="button"
                                variant="primary"
                                size="sm"
                                isLoading={deletingId === cat.id}
                                onClick={() => void handleDelete(cat)}
                              >
                                Confirm
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={deletingId === cat.id}
                                onClick={() => setConfirmDeleteId(null)}
                              >
                                Cancel
                              </Button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-2">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => openEditForm(cat)}
                                leftIcon={
                                  <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
                                }
                              >
                                Edit
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                isLoading={statusBusyId === cat.id}
                                onClick={() => void handleToggleStatus(cat)}
                              >
                                {cat.isActive ? "Deactivate" : "Activate"}
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setConfirmDeleteId(cat.id)}
                                aria-label={`Delete ${cat.name}`}
                              >
                                <Trash2
                                  className="w-3.5 h-3.5 text-error"
                                  aria-hidden="true"
                                />
                              </Button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Cards */}
              <ul className="lg:hidden divide-y divide-border-subtle">
                {data.items.map((cat) => (
                  <li key={cat.id} className="p-4 space-y-3 text-sm">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-[var(--radius-input)] border border-border-subtle overflow-hidden relative shrink-0 bg-surface-subtle">
                        <Image
                          src={cat.image}
                          alt={cat.name}
                          fill
                          unoptimized
                          className="object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-primary">{cat.name}</p>
                        <p className="text-xs font-mono text-text-muted">{cat.slug}</p>
                      </div>
                      <span className="text-xs font-medium text-primary tabular-nums">
                        {cat.itemCount} products
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={cn(
                          "inline-flex items-center px-2 py-0.5 font-medium border rounded-[var(--radius-badge)]",
                          cat.isActive
                            ? "bg-success/10 text-success border-success/25"
                            : "bg-surface-subtle text-text-muted border-border"
                        )}
                      >
                        {cat.isActive ? "Active" : "Inactive"}
                      </span>
                      <span className="text-text-muted">
                        Order: {cat.displayOrder}
                      </span>
                      {cat.isFeatured && (
                        <span className="text-secondary">Featured</span>
                      )}
                    </div>

                    {confirmDeleteId === cat.id ? (
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          isLoading={deletingId === cat.id}
                          onClick={() => void handleDelete(cat)}
                        >
                          Confirm Delete
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setConfirmDeleteId(null)}
                        >
                          Cancel
                        </Button>
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => openEditForm(cat)}
                        >
                          Edit
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          isLoading={statusBusyId === cat.id}
                          onClick={() => void handleToggleStatus(cat)}
                        >
                          {cat.isActive ? "Deactivate" : "Activate"}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setConfirmDeleteId(cat.id)}
                        >
                          Delete
                        </Button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>

              {/* Pagination */}
              <div className="px-6 py-4 border-t border-border-subtle flex items-center justify-between gap-4">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={loading || data.pagination.page <= 1}
                  onClick={() => handlePageChange(data.pagination.page - 1)}
                  leftIcon={<ChevronLeft className="w-4 h-4" aria-hidden="true" />}
                >
                  Previous
                </Button>
                <span className="text-xs text-text-muted tabular-nums">
                  Page {data.pagination.page} of {data.pagination.totalPages}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={
                    loading || data.pagination.page >= data.pagination.totalPages
                  }
                  onClick={() => handlePageChange(data.pagination.page + 1)}
                  rightIcon={<ChevronRight className="w-4 h-4" aria-hidden="true" />}
                >
                  Next
                </Button>
              </div>
            </>
          )}
        </section>
      ) : null}
    </div>
  );
}
