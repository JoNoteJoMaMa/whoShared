
(() => {
  if (window.__FB_VISIBLE_RESHARES_BRIDGE__) return;
  window.__FB_VISIBLE_RESHARES_BRIDGE__ = true;

  // Release builds keep developer diagnostics disabled.
  const DEBUG = false;

  // Facebook persisted GraphQL query IDs captured on 2026-08-20.
  // If Facebook changes them later, update the affected query IDs below.
  const INITIAL_DOC_ID = "38182205121395054";
  const PAGINATION_DOC_ID = "28043376955322692";
  const STORY_DETAILS_DOC_ID = "28259061760393824";
  const REPLIES_DOC_ID = "28110813145238162";
  const POST_REACTION_TOOLTIP_DOC_ID = "26417294487963485";
  const COMMENT_REACTION_TOOLTIP_DOC_ID = "9413041418817659";

  const providers = {
    "__relay_internal__pv__CometFeedStory_enable_reactor_facepilerelayprovider": false,
    "__relay_internal__pv__CometFeedStory_enable_social_bubblesrelayprovider": false,
    "__relay_internal__pv__CometFeedStory_enable_post_permalink_white_space_clickrelayprovider": false,
    "__relay_internal__pv__CometUFICommentActionLinksRewriteEnabledrelayprovider": false,
    "__relay_internal__pv__CometUFICommentAvatarStickerAnimatedImagerelayprovider": false,
    "__relay_internal__pv__IsWorkUserrelayprovider": false,
    "__relay_internal__pv__GHLShouldChangeSponsoredDataFieldNamerelayprovider": false,
    "__relay_internal__pv__TestPilotShouldIncludeDemoAdUseCaserelayprovider": false,
    "__relay_internal__pv__FBReels_deprecate_short_form_video_context_gkrelayprovider": false,
    "__relay_internal__pv__GHLShouldChangeAdIdFieldNamerelayprovider": false,
    "__relay_internal__pv__FBReels_enable_view_dubbed_audio_type_gkrelayprovider": false,
    "__relay_internal__pv__CometFeedShareMedia_shouldPrefetchShareImagerelayprovider": false,
    "__relay_internal__pv__CometImmersivePhotoCanUserDisable3DMotionrelayprovider": false,
    "__relay_internal__pv__WorkCometIsEmployeeGKProviderrelayprovider": false,
    "__relay_internal__pv__IsMergQAPollsrelayprovider": false,
    "__relay_internal__pv__FBReelsMediaFooter_comet_enable_reels_ads_gkrelayprovider": true,
    "__relay_internal__pv__CometUFIReactionsEnableShortNamerelayprovider": false,
    "__relay_internal__pv__CometUFICommentAutoTranslationTyperelayprovider": "AUTO_TRANSLATE",
    "__relay_internal__pv__CometUFIShareActionMigrationrelayprovider": true,
    "__relay_internal__pv__CometUFISingleLineUFIrelayprovider": false,
    "__relay_internal__pv__relay_provider_comet_ufi_ssr_seo_deferrelayprovider": true,
    "__relay_internal__pv__CometUFI_dedicated_comment_routable_dialog_gkrelayprovider": true
  };

  function parseChunks(text) {
    const lines = text.replace(/^\s*for\s*\(;;\);\s*/, "")
      .split("\n").map(line => line.trim()).filter(Boolean);
    if (!lines.length) throw new Error("Facebook returned an empty response.");
    return lines.map(line => {
      let chunk;
      try { chunk = JSON.parse(line); }
      catch { throw new Error("Facebook returned an unreadable response. Refresh Facebook and try again."); }
      if (!chunk || typeof chunk !== "object" || Array.isArray(chunk)) {
        throw new Error("Facebook returned an unexpected response.");
      }
      if (chunk.errors?.length || chunk.error) {
        throw new Error("Facebook could not complete this query. Refresh Facebook and try again.");
      }
      return chunk;
    });
  }

  async function graphqlRequest(friendlyName, docId, variables) {
    if (typeof require !== "function") {
      throw new Error("Facebook page modules are not available. Refresh the page and try again.");
    }

    const fb_dtsg = require("DTSGInitialData").token;
    const lsd = require("LSD").token;
    const userId = require("CurrentUserInitialData").USER_ID;
    const jazoest = "2" + [...fb_dtsg].reduce((sum, c) => sum + c.charCodeAt(0), 0);

    const body = new URLSearchParams({
      av: userId,
      __user: userId,
      __a: "1",
      __comet_req: "15",
      fb_dtsg,
      jazoest,
      lsd,
      fb_api_caller_class: "RelayModern",
      fb_api_req_friendly_name: friendlyName,
      server_timestamps: "true",
      variables: JSON.stringify(variables),
      doc_id: docId
    });

    const response = await fetch("/api/graphql/", {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "X-FB-Friendly-Name": friendlyName
      },
      body
    });

    const text = await response.text();
    if (!response.ok) throw new Error(`Facebook request failed (${response.status})`);
    return parseChunks(text);
  }

  function normalizeActor(node) {
    const story = node?.comet_sections?.context_layout?.story;
    const actor =
      story?.comet_sections?.actor_photo?.story?.actors?.[0] ||
      story?.comet_sections?.title?.story?.actors?.[0] ||
      story?.actors?.[0] ||
      node?.actors?.[0] ||
      node?.author ||
      node?.comet_sections?.actor_photo?.story?.actors?.[0] ||
      null;

    const avatar =
      actor?.profile_picture?.uri ||
      actor?.profile_picture_depth_0?.uri ||
      actor?.profile_picture_depth_0_increased?.uri ||
      actor?.profile_picture_depth_1?.uri ||
      actor?.profilePictureForReplyExpander?.uri ||
      story?.comet_sections?.actor_photo?.story?.actors?.[0]?.profile_picture?.uri ||
      node?.comet_sections?.actor_photo?.story?.actors?.[0]?.profile_picture?.uri ||
      node?.actors?.[0]?.profile_picture?.uri ||
      "";

    return actor ? {
      name: actor.name || "(unknown)",
      profile: actor.url || actor.profile_url || "",
      user_id: actor.id || "",
      avatar
    } : {
      name: "(unknown)",
      profile: "",
      user_id: "",
      avatar: ""
    };
  }

  function normalizeMessage(node) {
    const story = node?.comet_sections?.content?.story;
    return (
      story?.comet_sections?.message?.story?.message?.text ||
      story?.comet_sections?.message_container?.story?.message?.text ||
      story?.message?.text ||
      ""
    );
  }

  function normalizeTime(node) {
    const t = Number(node?.creation_time || 0);
    return t ? t * 1000 : 0;
  }

  function firstFinite(...values) {
    for (const value of values) {
      if (value === null || value === undefined || value === "") continue;
      const n = Number(value);
      if (Number.isFinite(n) && n >= 0) return n;
    }
    return null;
  }


  const REACTION_ID_TO_NAME = {
    "1635855486666999": "Like",
    "1678524932434102": "Love",
    "613557422527858": "Care",
    "115940658764963": "Haha",
    "478547315650144": "Wow",
    "908563459236466": "Sad",
    "444813342392137": "Angry"
  };

  function reactionTypeNames(topReactions) {
    const edges = topReactions?.edges || [];
    const out = [];

    for (const edge of edges) {
      const id = String(edge?.node?.id || "");
      const name =
        REACTION_ID_TO_NAME[id] ||
        edge?.node?.reaction_type ||
        edge?.node?.name ||
        edge?.node?.localized_name ||
        null;

      if (name && !out.includes(String(name))) {
        out.push(String(name));
      }
    }

    return out.slice(0, 3);
  }


  function reactionBreakdown(topReactions) {
    const edges = topReactions?.edges || [];
    const out = [];

    function namesFromConnection(connection) {
      const names = [];
      const candidates = [
        ...(connection?.edges || []).map(edge => edge?.node),
        ...(connection?.nodes || [])
      ];

      for (const actor of candidates) {
        const name = actor?.name || actor?.short_name || null;
        if (name && !names.includes(name)) names.push(name);
      }

      return names;
    }

    for (const edge of edges) {
      const id = String(edge?.node?.id || "");
      const type =
        REACTION_ID_TO_NAME[id] ||
        edge?.node?.reaction_type ||
        edge?.node?.name ||
        edge?.node?.localized_name ||
        null;

      const rawCount =
        edge?.reaction_count ??
        edge?.i18n_reaction_count ??
        null;

      const count =
        rawCount === null || rawCount === undefined
          ? null
          : Number(String(rawCount).replace(/,/g, ""));

      if (!type) continue;

      const names = [
        ...namesFromConnection(edge?.reactors),
        ...namesFromConnection(edge?.node?.reactors)
      ].filter((value, index, arr) => value && arr.indexOf(value) === index);

      out.push({
        type: String(type),
        reactionID: id || "",
        count: Number.isFinite(count) && count >= 0 ? count : null,
        names
      });
    }

    return out;
  }

  function sumTopReactionCounts(topReactions) {
    const edges = topReactions?.edges || [];
    if (!Array.isArray(edges) || !edges.length) return null;

    let sum = 0;
    let found = false;

    for (const edge of edges) {
      const n = Number(
        edge?.reaction_count ??
        edge?.i18n_reaction_count ??
        NaN
      );

      if (Number.isFinite(n) && n >= 0) {
        sum += n;
        found = true;
      }
    }

    return found ? sum : null;
  }

  function isReelReshareNode(node) {
    const ufiStory =
      node?.comet_sections
        ?.feedback
        ?.story
        ?.story_ufi_container
        ?.story ||
      null;

    const shareableURL =
      ufiStory
        ?.shareable_from_perspective_of_feed_ufi
        ?.url ||
      "";

    const tracking =
      ufiStory?.tracking ||
      node?.tracking ||
      "";

    // Facebook Reel reshares use an OUTER share post whose UFI can also carry
    // a pointer to the ORIGINAL Reel. The captured current response exposes
    // this as a /reel/... shareable URL and/or FBShortsShareAttachment.
    return (
      /\/reel\/\d+/i.test(String(shareableURL)) ||
      /FBShortsShareAttachment/i.test(String(tracking))
    );
  }


  function normalizeFeedback(node) {
    // Prefer the exact UFI target for the OUTER reshare story. This is the
    // same feedback target that Facebook uses for this individual shared post.
    const target =
      node?.comet_sections
        ?.feedback
        ?.story
        ?.story_ufi_container
        ?.story
        ?.feedback_context
        ?.feedback_target_with_context ||
      null;

    const summary =
      target?.comet_ufi_summary_and_actions_renderer?.feedback ||
      null;

    const story = node?.comet_sections?.context_layout?.story;

    const feedback =
      summary ||
      node?.feedback ||
      story?.feedback ||
      node?.comet_sections?.feedback?.story?.feedback ||
      null;

    const isReelReshare =
      isReelReshareNode(node);

    const reactions = firstFinite(
      feedback?.reaction_count?.count,
      feedback?.reaction_count,
      feedback?.i18n_reaction_count,
      feedback?.reactors?.count_reduced,
      sumTopReactionCounts(feedback?.top_reactions),

      // Safe OUTER-target fallbacks.
      target?.reaction_count?.count,
      target?.reaction_count,
      sumTopReactionCounts(target?.top_reactions)
    );

    // IMPORTANT FOR REEL RESHARES:
    //
    // In the captured Reel-reshare response, the OUTER shared post's real
    // comment count is stored under target.comment_list_renderer, while
    // comet_ufi_summary_and_actions_renderer.feedback does not carry that
    // count. Older versions therefore treated row.comments as "missing", and
    // later filled it from the secondary detail query, which can describe the
    // ORIGINAL Reel instead.
    //
    // Read the OUTER target's comment renderer FIRST, including zero.
    const comments = firstFinite(
      target
        ?.comment_list_renderer
        ?.feedback
        ?.comment_rendering_instance
        ?.comments
        ?.total_count,

      target
        ?.comment_list_renderer
        ?.feedback
        ?.comment_rendering_instance_for_feed_location
        ?.comments
        ?.total_count,

      target
        ?.comment_list_renderer
        ?.feedback
        ?.comment_rendering_instance_for_feed_location
        ?.comments
        ?.count,

      feedback?.comments_count_summary_renderer
        ?.feedback
        ?.comment_rendering_instance
        ?.comments
        ?.total_count,

      feedback?.comment_rendering_instance?.comments?.total_count,
      feedback?.comment_count?.total_count,
      feedback?.comment_count?.count,
      feedback?.comment_count,
      feedback?.comments?.count,
      feedback?.total_comment_count
    );

    // Only accept share counts that are explicitly scoped to the OUTER target
    // or its OUTER summary. For Reel reshares Facebook often omits this field.
    // In that case keep it null rather than borrowing the original Reel's
    // reshare count from a secondary story-detail response.
    const shares = firstFinite(
      target?.share_count?.count,
      target?.share_count,
      target?.i18n_share_count,
      target?.reshares?.count,
      target?.share_count_reduced,

      feedback?.share_count?.count,
      feedback?.share_count,
      feedback?.i18n_share_count,
      feedback?.reshares?.count,
      feedback?.share_count_reduced
    );

    return {
      reactions,
      comments,
      shares,
      feedbackID:
        feedback?.id ||
        target?.id ||
        node?.feedback?.id ||
        story?.feedback?.id ||
        "",
      reactionTypes: reactionTypeNames(feedback?.top_reactions),
      reactionBreakdown: reactionBreakdown(feedback?.top_reactions),
      isReelReshare
    };
  }

  function postIDFromComment(comment) {
    const id = String(comment?.id || "");

    if (id) {
      try {
        const padded = id + "=".repeat((4 - (id.length % 4)) % 4);
        const decoded = atob(padded);
        const match = decoded.match(/^comment:(\d+)_/);
        if (match) return match[1];
      } catch (_) {}
    }

    const legacyToken =
      comment?.comet_comment_author_name_and_badges_renderer
        ?.comment
        ?.legacy_token ||
      "";

    const tokenMatch = String(legacyToken).match(/^(\d+)_/);
    if (tokenMatch) return tokenMatch[1];

    const shareFbid =
      comment?.comet_comment_author_name_and_badges_renderer
        ?.comment
        ?.parent_feedback
        ?.share_fbid;

    return shareFbid ? String(shareFbid) : "";
  }

  function normalizeComment(comment) {
    if (!comment || typeof comment !== "object") return null;

    const author =
      comment.author ||
      comment.user ||
      comment?.comet_comment_author_name_and_badges_renderer?.comment?.author ||
      null;

    const avatar =
      author?.profile_picture?.uri ||
      author?.profile_picture_depth_0?.uri ||
      author?.profile_picture_depth_0_increased?.uri ||
      author?.profile_picture_depth_1?.uri ||
      author?.profilePictureForReplyExpander?.uri ||
      comment?.user?.profile_picture?.uri ||
      "";

    const authorRendererUser =
      comment?.comet_comment_author_name_and_badges_renderer
        ?.comment
        ?.user ||
      null;

    const authorID =
      author?.id ||
      authorRendererUser?.id ||
      "";

    const profile =
      author?.url ||
      author?.profile_url ||
      author?.mobileUrl ||
      authorRendererUser?.url ||
      authorRendererUser?.profile_url ||
      authorRendererUser?.mobileUrl ||
      (authorID ? `https://www.facebook.com/${authorID}` : "");

    const body =
      comment?.body?.text ||
      comment?.message?.text ||
      comment?.text ||
      "";

    const feedback = comment?.feedback || {};

    const reactionCount = firstFinite(
      feedback?.reaction_count?.count,
      feedback?.reaction_count,
      feedback?.reactors?.count_reduced,
      sumTopReactionCounts(feedback?.top_reactions),
      comment?.reaction_count?.count,
      comment?.reaction_count
    );

    const commentReactionTypes =
      reactionTypeNames(feedback?.top_reactions);

    const commentReactionBreakdown =
      reactionBreakdown(feedback?.top_reactions);

    const replies =
      feedback?.replies_connection?.edges ||
      comment?.replies_connection?.edges ||
      [];

    // Facebook's native reshare dialog often stores the visible
    // "X replied · N replies" information here, even when the actual reply
    // body is not included in replies_connection yet.
    const replyPreviewNode =
      feedback?.parent_object_ent
        ?.inline_replies_expander_renderer
        ?.interesting_reply ||
      null;

    const replyPreviewAuthor = replyPreviewNode?.author || null;

    const replyPreview = replyPreviewNode
      ? {
          id: replyPreviewNode.id || "",
          name:
            replyPreviewAuthor?.name ||
            replyPreviewAuthor?.short_name ||
            "",
          user_id: replyPreviewAuthor?.id || "",
          profile:
            replyPreviewAuthor?.url ||
            replyPreviewAuthor?.profile_url ||
            (
              replyPreviewAuthor?.id
                ? `https://www.facebook.com/${replyPreviewAuthor.id}`
                : ""
            ),
          avatar:
            replyPreviewAuthor?.profilePictureForReplyExpander?.uri ||
            replyPreviewAuthor?.profile_picture?.uri ||
            "",
          created_time:
            Number(replyPreviewNode.created_time || 0) * 1000 || 0
        }
      : null;

    const replyCount = firstFinite(
      feedback?.replies_fields?.total_count,
      feedback?.replies_fields?.count,
      feedback?.replies_connection?.count,
      comment?.replies_connection?.count,
      Array.isArray(replies) ? replies.length : null
    );

    const expansionToken =
      feedback?.expansion_info?.expansion_token ||
      comment?.expansion_info?.expansion_token ||
      "";

    const repliesPageInfo =
      feedback?.replies_connection?.page_info ||
      comment?.replies_connection?.page_info ||
      null;

    // Keep feedback ID + expansion token as an ATOMIC pair.
    // Different Facebook renderer copies of the same comment can contain
    // different partial feedback objects. Older versions merged feedback_id
    // and expansionToken independently, which could accidentally combine an
    // ID from one copy with a token from another.
    const replyQuery =
      feedback?.id && expansionToken
        ? {
            feedbackID: String(feedback.id),
            expansionToken: String(expansionToken),
            score:
              10 +
              (Number(replyCount || 0) > 0 ? 3 : 0) +
              (replyPreview ? 2 : 0) +
              (repliesPageInfo ? 1 : 0)
          }
        : null;

    return {
      id: comment.id || comment.legacy_fbid || "",
      feedback_id: feedback?.id || "",
      post_id: postIDFromComment(comment),
      depth:
        Number.isFinite(Number(comment?.depth))
          ? Number(comment.depth)
          : null,
      direct_parent_id: comment?.comment_direct_parent?.id || "",
      name: author?.name || author?.short_name || authorRendererUser?.name || "(unknown)",
      user_id: authorID,
      profile,
      avatar,
      text: body,
      created_time: Number(comment.created_time || 0) * 1000 || 0,
      reactions: reactionCount,
      reactionTypes: commentReactionTypes,
      reactionBreakdown: commentReactionBreakdown,
      replyCount,
      replyPreview,
      expansionToken,
      replyQueries: replyQuery ? [replyQuery] : [],
      repliesPageInfo,
      replies: Array.isArray(replies)
        ? replies.map(edge => normalizeComment(edge?.node || edge)).filter(Boolean)
        : []
    };
  }

  function initialCommentsForNode(node) {
    const target =
      node?.comet_sections
        ?.feedback
        ?.story
        ?.story_ufi_container
        ?.story
        ?.feedback_context
        ?.feedback_target_with_context ||
      null;

    if (!target) return [];

    // IMPORTANT:
    // top_level_comments contains only the lightweight copy of a comment.
    // Facebook's native reply metadata lives in the richer
    // comment_list_renderer tree:
    //
    // comment_list_renderer
    //   .feedback
    //   .comment_rendering_instance_for_feed_location
    //   .comments
    //
    // extractCommentsFromChunks merges the rich + lightweight copies by ID,
    // preserving replies_fields and interesting_reply.
    return extractCommentsFromChunks(
      [
        target?.comment_list_renderer || null,
        target?.top_level_comments || null
      ],
      {
        expectedPostID: node?.post_id ? String(node.post_id) : "",
        topLevelOnly: true
      }
    );
  }

  function extractCommentsFromChunks(chunks, options = {}) {
    // Facebook can return the SAME comment more than once in one response:
    // - a simple top_level_comments copy
    // - a richer comment_list_renderer copy with replies_fields and
    //   inline_replies_expander_renderer.interesting_reply
    //
    // Older versions kept the first copy and discarded later duplicates.
    // That is why native "X replied · N replies" metadata disappeared.
    const byKey = new Map();
    const visited = new WeakSet();

    function keyFor(comment) {
      return (
        comment?.id ||
        `${comment?.user_id || ""}:${comment?.created_time || 0}:${comment?.text || ""}`
      );
    }

    function mergeNormalized(oldItem, newItem) {
      if (!oldItem) return { ...newItem };
      if (!newItem) return { ...oldItem };

      const oldReplies = Array.isArray(oldItem.replies) ? oldItem.replies : [];
      const newReplies = Array.isArray(newItem.replies) ? newItem.replies : [];

      const replyMap = new Map();

      for (const reply of [...oldReplies, ...newReplies]) {
        const key = keyFor(reply);
        if (!key) continue;

        if (!replyMap.has(key)) {
          replyMap.set(key, reply);
        } else {
          replyMap.set(key, {
            ...replyMap.get(key),
            ...reply
          });
        }
      }

      const reactionTypes = [
        ...(oldItem.reactionTypes || []),
        ...(newItem.reactionTypes || [])
      ].filter((value, index, arr) => value && arr.indexOf(value) === index);

      const replyQueryMap = new Map();
      for (const query of [
        ...(oldItem.replyQueries || []),
        ...(newItem.replyQueries || [])
      ]) {
        if (!query?.feedbackID || !query?.expansionToken) continue;
        const key = `${query.feedbackID}|${query.expansionToken}`;
        const previous = replyQueryMap.get(key);
        if (!previous || Number(query.score || 0) > Number(previous.score || 0)) {
          replyQueryMap.set(key, query);
        }
      }

      const replyQueries = [...replyQueryMap.values()]
        .sort((a, b) => Number(b.score || 0) - Number(a.score || 0));

      const bestReplyQuery = replyQueries[0] || null;

      return {
        ...oldItem,
        ...newItem,

        name: newItem.name || oldItem.name,
        profile: newItem.profile || oldItem.profile,
        avatar: newItem.avatar || oldItem.avatar,
        text: newItem.text || oldItem.text,
        created_time: newItem.created_time || oldItem.created_time,

        reactions:
          newItem.reactions !== null && newItem.reactions !== undefined
            ? newItem.reactions
            : oldItem.reactions,

        reactionTypes,

        replyCount: Math.max(
          Number(oldItem.replyCount || 0),
          Number(newItem.replyCount || 0),
          replyMap.size
        ),

        // Prefer the richer native interesting-reply preview whenever present.
        replyPreview:
          newItem.replyPreview ||
          oldItem.replyPreview ||
          null,

        // Never cross-pair an ID and token from different renderer copies.
        feedback_id:
          bestReplyQuery?.feedbackID ||
          newItem.feedback_id ||
          oldItem.feedback_id ||
          "",

        expansionToken:
          bestReplyQuery?.expansionToken ||
          newItem.expansionToken ||
          oldItem.expansionToken ||
          "",

        replyQueries,

        repliesPageInfo:
          newItem.repliesPageInfo ||
          oldItem.repliesPageInfo ||
          null,

        replies: [...replyMap.values()]
      };
    }

    function add(comment) {
      const normalized = normalizeComment(comment);
      if (!normalized) return;

      const key = keyFor(normalized);
      if (!key) return;

      // Some Facebook renderer helper nodes look like comments and have an
      // author/name but no real body. Rendering them creates empty bubbles.
      if (!String(normalized.text || "").trim()) return;

      // Do not promote nested replies into the top-level comment list.
      // Private/friends-only shares often return richer comment trees than
      // public shares, so a recursive walk can otherwise render replies twice:
      // once as a top-level comment and again under their real parent.
      if (
        options.topLevelOnly &&
        (
          Number(normalized.depth || 0) > 0 ||
          !!normalized.direct_parent_id
        )
      ) {
        return;
      }

      // The collapsed story response can contain comments for both the OUTER
      // reshare and an attached/original story. Keep only comments whose
      // encoded Facebook comment id belongs to this shared post.
      if (
        options.expectedPostID &&
        normalized.post_id &&
        String(normalized.post_id) !== String(options.expectedPostID)
      ) {
        return;
      }

      byKey.set(
        key,
        mergeNormalized(byKey.get(key), normalized)
      );
    }

    function walk(value, depth = 0) {
      if (!value || typeof value !== "object" || depth > 40) return;
      if (visited.has(value)) return;
      visited.add(value);

      const looksLikeComment =
        value.__typename === "Comment" ||
        (
          typeof value.id === "string" &&
          value.id.startsWith("Y29tbWVudD") &&
          (value.author || value.body || value.feedback)
        );

      if (looksLikeComment) add(value);

      if (Array.isArray(value)) {
        value.forEach(item => walk(item, depth + 1));
      } else {
        for (const child of Object.values(value)) {
          walk(child, depth + 1);
        }
      }
    }

    chunks.forEach(chunk => walk(chunk, 0));

    const found = [...byKey.values()];
    found.sort((a, b) => (b.created_time || 0) - (a.created_time || 0));
    return found;
  }


  function normalizePrivacy(node) {
    const story =
      node?.comet_sections?.context_layout?.story ||
      null;

    const metadata =
      story?.comet_sections?.metadata ||
      node?.comet_sections?.context_layout?.story?.metadata ||
      [];

    let privacyScope =
      node?.privacy_scope ||
      story?.privacy_scope ||
      null;

    if (!privacyScope && Array.isArray(metadata)) {
      for (const item of metadata) {
        const scope =
          item?.story?.privacy_scope ||
          item?.privacy_scope ||
          null;

        if (scope) {
          privacyScope = scope;
          break;
        }
      }
    }

    const iconName =
      privacyScope?.icon_image?.name ||
      privacyScope?.icon?.name ||
      "";

    const description =
      privacyScope?.description ||
      privacyScope?.label ||
      "";

    if (!iconName && !description) {
      return {
        privacyIcon: "",
        privacyDescription: "",
        isPublic: null
      };
    }

    const normalized = String(iconName || "").toLowerCase();
    const isPublic =
      normalized === "everyone" ||
      normalized === "public";

    return {
      privacyIcon: normalized,
      privacyDescription: String(description || ""),
      isPublic
    };
  }


  function normalizeDestinationGroup(node) {
    const outerStory =
      node?.comet_sections?.context_layout?.story ||
      null;

    // The outer reshare story contains Facebook's native directed title:
    //   <person> ▸ <destination group>
    //
    // Do not use attached_story here: that can describe the original post's
    // group instead of the destination of this reshare.
    const directedTitle =
      outerStory?.comet_sections?.title?.story ||
      null;

    const target =
      directedTitle?.to ||
      null;

    const isGroup =
      target?.__typename === "Group" ||
      target?.__isActor === "Group" ||
      target?.__isEntity === "Group";

    if (!isGroup) {
      return {
        isGroupShare: false,
        groupID: "",
        groupName: "",
        groupURL: ""
      };
    }

    return {
      isGroupShare: true,
      groupID: String(target?.id || ""),
      groupName: String(target?.name || ""),
      groupURL: String(
        target?.url ||
        target?.profile_url ||
        ""
      )
    };
  }

  function normalizeEdge(edge) {
    const node = edge?.node || {};
    const actor = normalizeActor(node);
    const counts = normalizeFeedback(node);
    const privacy = normalizePrivacy(node);
    const destinationGroup = normalizeDestinationGroup(node);

    return {
      name: actor.name,
      profile: actor.profile,
      user_id: actor.user_id,
      avatar: actor.avatar,
      post_id: node.post_id || "",
      story_id: node.id || "",
      post_url:
        node.permalink_url ||
        node.url ||
        node?.comet_sections?.context_layout?.story?.url ||
        "",
      feedback_id: counts.feedbackID || "",
      creation_time: normalizeTime(node),
      message: normalizeMessage(node),

      isGroupShare: destinationGroup.isGroupShare,
      group_id: destinationGroup.groupID,
      group_name: destinationGroup.groupName,
      group_url: destinationGroup.groupURL,

      privacyIcon: privacy.privacyIcon,
      privacyDescription: privacy.privacyDescription,
      isPublic: privacy.isPublic,
      reactions: counts.reactions,
      comments: counts.comments,
      shares: counts.shares,
      isReelReshare: !!counts.isReelReshare,
      reactionTypes: counts.reactionTypes || [],
      reactionBreakdown: counts.reactionBreakdown || [],
      initialComments: initialCommentsForNode(node)
    };
  }


  function countNumber(value) {
    if (value === null || value === undefined || value === "") return null;

    if (typeof value === "number") {
      return Number.isFinite(value) && value >= 0 ? value : null;
    }

    if (typeof value === "string") {
      const match = value.replace(/,/g, "").match(/\d+(?:\.\d+)?/);
      if (!match) return null;
      const n = Number(match[0]);
      return Number.isFinite(n) && n >= 0 ? n : null;
    }

    return null;
  }

  function reactionNamesFrom(obj) {
    const out = [];

    const edges =
      obj?.top_reactions?.edges ||
      obj?.feedback?.top_reactions?.edges ||
      [];

    if (Array.isArray(edges)) {
      for (const edge of edges) {
        const id = String(edge?.node?.id || "");
        const name =
          REACTION_ID_TO_NAME[id] ||
          edge?.node?.reaction_type ||
          edge?.node?.name ||
          edge?.node?.localized_name ||
          null;
        if (name && !out.includes(String(name))) {
          out.push(String(name));
        }
      }
    }

    return out.slice(0, 3);
  }

  function extractEngagement(obj) {
    if (!obj || typeof obj !== "object") {
      return {
        reactions: null,
        comments: null,
        shares: null,
        reactionTypes: []
      };
    }

    const reactions = firstFinite(
      countNumber(obj?.reaction_count?.count),
      countNumber(obj?.reaction_count),
      countNumber(obj?.i18n_reaction_count),
      countNumber(obj?.top_reactions?.count)
    );

    const comments = firstFinite(
      countNumber(obj?.comment_count?.total_count),
      countNumber(obj?.comment_count?.count),
      countNumber(obj?.comment_count),
      countNumber(obj?.comments?.total_count),
      countNumber(obj?.comments?.count),
      countNumber(obj?.total_comment_count),
      countNumber(obj?.comment_rendering_instance?.comments?.total_count)
    );

    const shares = firstFinite(
      countNumber(obj?.share_count?.count),
      countNumber(obj?.share_count),
      countNumber(obj?.i18n_share_count),
      countNumber(obj?.reshares?.count),
      countNumber(obj?.share_count_reduced)
    );

    return {
      reactions,
      comments,
      shares,
      reactionTypes: reactionNamesFrom(obj),
      reactionBreakdown: reactionBreakdown(obj?.top_reactions)
    };
  }

  function findBestEngagement(chunks, postID) {
    const candidates = [];
    const visited = new WeakSet();

    function decodedFeedbackPostID(rawValue) {
      const raw = String(rawValue || "");
      if (!raw) return "";

      try {
        const padded =
          raw + "=".repeat((4 - (raw.length % 4)) % 4);
        const decoded = atob(padded);
        const match = decoded.match(/^feedback:(\d+)$/);
        return match ? match[1] : "";
      } catch (_) {
        return "";
      }
    }

    function walk(value, path = "", depth = 0) {
      if (!value || typeof value !== "object" || depth > 35) return;
      if (visited.has(value)) return;
      visited.add(value);

      // A reshare can contain the ORIGINAL post under attached_story.
      // Engagement inside that subtree belongs to the original post, not to
      // the outer shared post. Older builds only reduced its score, which
      // still allowed the original post's large comment/share totals to win
      // when the outer reshare had sparse feedback fields.
      //
      // Do not consider or descend into attached_story at all when selecting
      // engagement for the outer reshare.
      if (/(^|\.)attached_story(?:\.|$|\[)/i.test(path)) {
        return;
      }

      const counts = extractEngagement(value);
      const hasCount =
        counts.reactions !== null ||
        counts.comments !== null ||
        counts.shares !== null;

      if (hasCount) {
        let score = 0;

        const ids = [
          value?.subscription_target_id,
          value?.share_fbid,
          value?.post_id,
          value?.top_level_post_id
        ].filter(Boolean).map(String);

        const feedbackPostIDs = [
          value?.id,
          value?.feedback?.id,
          value?.feedback_target_id,
          value?.subscription_target_id
        ]
          .map(decodedFeedbackPostID)
          .filter(Boolean);

        const exactPostMatch =
          !!postID &&
          (
            ids.includes(String(postID)) ||
            feedbackPostIDs.includes(String(postID))
          );

        if (exactPostMatch) score += 500;
        if (counts.reactions !== null) score += 12;
        if (counts.comments !== null) score += 12;
        if (counts.shares !== null) score += 12;

        // Facebook's outer UFI summary/action renderer is the preferred
        // source for the shared post itself.
        if (/ufi|summary_and_actions/i.test(path)) score += 45;

        // If a candidate explicitly identifies a DIFFERENT post, make it very
        // unlikely to beat an unlabelled outer-story candidate.
        if (
          postID &&
          !exactPostMatch &&
          (ids.length || feedbackPostIDs.length)
        ) {
          score -= 300;
        }

        candidates.push({
          ...counts,
          score,
          exactPostMatch
        });
      }

      if (Array.isArray(value)) {
        value.forEach((item, i) => walk(item, `${path}[${i}]`, depth + 1));
      } else {
        for (const [key, child] of Object.entries(value)) {
          walk(child, path ? `${path}.${key}` : key, depth + 1);
        }
      }
    }

    chunks.forEach((chunk, i) => walk(chunk, `chunk[${i}]`));

    const exactCandidates =
      candidates.filter(candidate => candidate.exactPostMatch);

    const pool =
      exactCandidates.length
        ? exactCandidates
        : candidates;

    pool.sort((a, b) => b.score - a.score);

    return pool[0] || {
      reactions: null,
      comments: null,
      shares: null,
      reactionTypes: [],
      reactionBreakdown: []
    };
  }

  async function loadStoryDetails(storyID, postID) {
    if (!storyID) {
      return { reactions: null, comments: null, shares: null };
    }

    const detailProviders = {
      "__relay_internal__pv__GHLShouldChangeSponsoredDataFieldNamerelayprovider": false,
      "__relay_internal__pv__GHLShouldChangeAdIdFieldNamerelayprovider": false,
      "__relay_internal__pv__CometUFICommentActionLinksRewriteEnabledrelayprovider": false,
      "__relay_internal__pv__CometUFICommentAvatarStickerAnimatedImagerelayprovider": false,
      "__relay_internal__pv__IsWorkUserrelayprovider": false,
      "__relay_internal__pv__TestPilotShouldIncludeDemoAdUseCaserelayprovider": false,
      "__relay_internal__pv__FBReels_enable_view_dubbed_audio_type_gkrelayprovider": false,
      "__relay_internal__pv__CometFeedShareMedia_shouldPrefetchShareImagerelayprovider": false,
      "__relay_internal__pv__CometImmersivePhotoCanUserDisable3DMotionrelayprovider": false,
      "__relay_internal__pv__WorkCometIsEmployeeGKProviderrelayprovider": false,
      "__relay_internal__pv__IsMergQAPollsrelayprovider": false,
      "__relay_internal__pv__FBReels_deprecate_short_form_video_context_gkrelayprovider": false,
      "__relay_internal__pv__FBReelsMediaFooter_comet_enable_reels_ads_gkrelayprovider": true
    };

    const variables = {
      feedLocation: "SHARE_OVERLAY",
      privacySelectorRenderLocation: "COMET_STREAM",
      renderLocation: "reshares_dialog",
      scale: window.devicePixelRatio || 1,
      storyID,
      ...detailProviders
    };

    const chunks = await graphqlRequest(
      "CometFeedStoryInitiallyCollapsedContentQuery",
      STORY_DETAILS_DOC_ID,
      variables
    );

    const best = findBestEngagement(chunks, postID);

    return {
      reactions: best.reactions,
      comments: best.comments,
      shares: best.shares,
      reactionTypes: best.reactionTypes || [],
      reactionBreakdown: best.reactionBreakdown || [],
      commentItems: extractCommentsFromChunks(
        chunks,
        {
          expectedPostID: postID ? String(postID) : "",
          topLevelOnly: true
        }
      )
    };
  }


  async function loadReplies(
    feedbackID,
    expansionToken,
    cursor = null,
    expectedCount = null
  ) {
    if (!feedbackID) {
      throw new Error("Missing comment feedback ID.");
    }
    if (!expansionToken) {
      throw new Error("Facebook did not expose a reply expansion token for this comment.");
    }

    const replyProviders = {
      "__relay_internal__pv__CometUFICommentAutoTranslationTyperelayprovider": "AUTO_TRANSLATE",
      "__relay_internal__pv__CometUFICommentAvatarStickerAnimatedImagerelayprovider": false,
      "__relay_internal__pv__CometUFICommentActionLinksRewriteEnabledrelayprovider": false,
      "__relay_internal__pv__IsWorkUserrelayprovider": false
    };

    // Native Facebook behavior confirmed from a real 5-reply thread:
    // on the FIRST expansion request, all four reply-pagination fields are null.
    // Facebook returned all 5 replies in one replies_connection response.
    const isContinuation = !!cursor;

    const explicitInitialCount =
      !isContinuation &&
      Number.isFinite(Number(expectedCount)) &&
      Number(expectedCount) > 0
        ? Math.min(50, Math.max(1, Number(expectedCount)))
        : null;

    const variables = {
      clientKey: null,
      expansionToken,
      feedLocation: "SHARE_OVERLAY",
      focusCommentID: null,

      // Normal initial expansion follows Facebook's captured native request:
      // all pagination values are null.
      //
      // Some small threads (especially 2-reply threads) can still come back
      // under-filled with only the interesting/preview reply. In that case
      // content.js retries once with expectedCount, which becomes an explicit
      // repliesAfterCount here.
      repliesAfterCount:
        isContinuation
          ? 10
          : explicitInitialCount,

      repliesAfterCursor:
        isContinuation
          ? cursor
          : null,

      repliesBeforeCount: null,
      repliesBeforeCursor: null,
      scale: window.devicePixelRatio || 1,
      useDefaultActor: false,
      id: feedbackID,
      ...replyProviders
    };

    const chunks = await graphqlRequest(
      "Depth1CommentsListPaginationQuery",
      REPLIES_DOC_ID,
      variables
    );

    let edges = [];
    let pageInfo = null;

    for (const chunk of chunks) {
      const connection = chunk?.data?.node?.replies_connection;
      if (!connection) continue;

      if (Array.isArray(connection.edges)) {
        edges.push(...connection.edges);
      }

      if (connection.page_info) {
        pageInfo = connection.page_info;
      }
    }

    return {
      replies: edges
        .map(edge => normalizeComment(edge?.node || edge))
        .filter(reply => reply && String(reply.text || "").trim()),
      cursor: pageInfo?.end_cursor || null,
      startCursor: pageInfo?.start_cursor || null,
      hasNextPage: !!pageInfo?.has_next_page
    };
  }


  async function loadPostReactionTooltip(feedbackTargetID, reactionID) {
    if (!feedbackTargetID) {
      throw new Error("Missing feedback ID for reaction tooltip.");
    }
    if (!reactionID) {
      throw new Error("Missing reaction ID for reaction tooltip.");
    }

    const chunks = await graphqlRequest(
      "CometUFIReactionIconTooltipContentQuery",
      POST_REACTION_TOOLTIP_DOC_ID,
      {
        feedbackTargetID,
        reactionID
      }
    );

    let feedback = null;

    for (const chunk of chunks) {
      if (chunk?.data?.feedback) {
        feedback = chunk.data.feedback;
      }
    }

    const names = [];

    for (const actor of [
      ...(feedback?.important_reactors?.nodes || []),
      ...(feedback?.reactors?.nodes || [])
    ]) {
      const name = actor?.name || actor?.short_name || null;
      if (name && !names.includes(name)) names.push(name);
    }

    return {
      count:
        Number(feedback?.reactors?.count ?? names.length ?? 0) || 0,
      totalReactionCount:
        Number(feedback?.total_reaction_count?.count ?? 0) || 0,
      names
    };
  }

  async function loadCommentReactionTooltip(feedbackTargetID) {
    if (!feedbackTargetID) {
      throw new Error("Missing comment feedback ID for reaction tooltip.");
    }

    const chunks = await graphqlRequest(
      "CometUFICommentReactionIconTooltipContentQuery",
      COMMENT_REACTION_TOOLTIP_DOC_ID,
      {
        feedbackTargetID
      }
    );

    let feedback = null;

    for (const chunk of chunks) {
      if (chunk?.data?.feedback) {
        feedback = chunk.data.feedback;
      }
    }

    const summary =
      feedback?.top_reactions?.summary ||
      [];

    const items = [];

    for (const entry of summary) {
      const reactionID = String(entry?.reaction?.id || "");
      const type =
        REACTION_ID_TO_NAME[reactionID] ||
        reactionID ||
        "Reaction";

      const names = [];

      for (const actor of entry?.interesting_reactors || []) {
        const name = actor?.name || actor?.short_name || null;
        if (name && !names.includes(name)) names.push(name);
      }

      items.push({
        type,
        reactionID,
        count:
          Number(
            entry?.reaction_count ??
            String(entry?.reaction_count_reduced || "").replace(/,/g, "")
          ) || 0,
        names
      });
    }

    return { items };
  }

  function ensureFeedbackID(fid) {
    if (!fid) return "";
    let s = String(fid).trim();
    if (/^\d{8,}$/.test(s)) {
      return btoa(`feedback:${s}`);
    }
    if (/^feedback:\d{8,}$/.test(s)) {
      return btoa(s);
    }
    try {
      const padded = s + "=".repeat((4 - (s.length % 4)) % 4);
      const decoded = atob(padded.replace(/-/g, "+").replace(/_/g, "/"));
      if (/^feedback:\d{8,}$/.test(decoded)) {
        return btoa(decoded);
      }
    } catch (_) {}
    return s;
  }

  async function loadInitial(feedbackID) {
    feedbackID = ensureFeedbackID(feedbackID);
    const variables = {
      feedbackID,
      feedbackSource: 1,
      feedLocation: "SHARE_OVERLAY",
      privacySelectorRenderLocation: "COMET_STREAM",
      renderLocation: "reshares_dialog",
      scale: window.devicePixelRatio || 1,
      ...providers
    };

    const chunks = await graphqlRequest(
      "CometResharesDialogQuery",
      INITIAL_DOC_ID,
      variables
    );

    const feedbackPayloads = chunks
      .map(chunk => chunk?.data?.feedback)
      .filter(value => value !== undefined);

    if (!feedbackPayloads.some(feedback => Array.isArray(feedback?.reshares?.edges))) {
      // Facebook may omit the reshares connection for a valid target with no
      // visible reshares. A null/missing feedback target still indicates that
      // the resolved ID cannot be queried.
      if (feedbackPayloads.some(feedback => feedback && typeof feedback === "object")) {
        return { rows: [], cursor: null, hasNextPage: false };
      }
      throw new Error("Facebook did not return the requested shares. Refresh Facebook and try again.");
    }

    let edges = [];
    let pageInfo = null;

    for (const chunk of chunks) {
      const r = chunk?.data?.feedback?.reshares;
      if (!r) continue;
      if (Array.isArray(r.edges)) edges.push(...r.edges);
      if (r.page_info) pageInfo = r.page_info;
    }

    if (pageInfo?.has_next_page && !pageInfo.end_cursor) {
      throw new Error("Facebook returned shares without a continuation cursor.");
    }

    return {
      rows: edges.map(normalizeEdge),
      cursor: pageInfo?.end_cursor || null,
      hasNextPage: !!pageInfo?.has_next_page
    };
  }

  async function loadNext(feedbackID, cursor) {
    feedbackID = ensureFeedbackID(feedbackID);
    const variables = {
      count: 10,
      cursor,
      feedLocation: "SHARE_OVERLAY",
      feedbackSource: 1,
      focusCommentID: null,
      privacySelectorRenderLocation: "COMET_STREAM",
      referringStoryRenderLocation: null,
      renderLocation: "reshares_dialog",
      scale: window.devicePixelRatio || 1,
      useDefaultActor: false,
      id: feedbackID,
      ...providers
    };

    const chunks = await graphqlRequest(
      "CometResharesFeedPaginationQuery",
      PAGINATION_DOC_ID,
      variables
    );

    if (!chunks.some(chunk => Array.isArray(chunk?.data?.node?.reshares?.edges))) {
      throw new Error("Facebook did not return the requested shares. Refresh Facebook and try again.");
    }

    let edges = [];
    let pageInfo = null;

    for (const chunk of chunks) {
      const r = chunk?.data?.node?.reshares;
      if (!r) continue;
      if (Array.isArray(r.edges)) edges.push(...r.edges);
      if (r.page_info) pageInfo = r.page_info;
    }

    if (pageInfo?.has_next_page && !pageInfo.end_cursor) {
      throw new Error("Facebook returned shares without a continuation cursor.");
    }

    return {
      rows: edges.map(normalizeEdge),
      cursor: pageInfo?.end_cursor || null,
      hasNextPage: !!pageInfo?.has_next_page
    };
  }


  function resolveFeedbackFromPageDOM(
    resolveKey,
    expectedReelID = ""
  ) {
    if (!resolveKey && !expectedReelID) return null;

    expectedReelID = String(expectedReelID || "");
    if (!/^\d{6,}$/.test(expectedReelID)) {
      expectedReelID = "";
    }

    let marker = [...document.querySelectorAll("[data-fbvr-resolve-key]")]
      .find(el => el.getAttribute("data-fbvr-resolve-key") === resolveKey);

    let markedRoot = [...document.querySelectorAll("[data-fbvr-resolve-root-key]")]
      .find(el => el.getAttribute("data-fbvr-resolve-root-key") === resolveKey);

    // A disappeared click target must never become the first post on the page.
    if (!marker && !markedRoot && !expectedReelID) return null;
    const localRoot = markedRoot || marker;
    const scopedPost = !expectedReelID;
    if (scopedPost && !localRoot) return null;

    // This resolver runs in Facebook's main world. Large Relay/Fiber graphs can
    // contain hundreds of thousands of objects, so a single unbounded scan can
    // freeze the tab. Keep DOM resolution brief; content.js has permalink/HTML
    // fallbacks when the local React data cannot be resolved within this budget.
    const resolveStartedAt = typeof performance !== "undefined"
      ? performance.now()
      : Date.now();
    const resolveBudgetMs = expectedReelID ? 250 : 180;
    const outOfResolveBudget = () => {
      const now = typeof performance !== "undefined" ? performance.now() : Date.now();
      return now - resolveStartedAt >= resolveBudgetMs;
    };

    const candidates = [];
    const seenCandidateKeys = new Set();
    const permalinkHints = new Map();

    const isPhotoOrMediaViewer =
      String(location.pathname || "").toLowerCase().startsWith("/photo") ||
      String(location.pathname || "").toLowerCase().startsWith("/watch") ||
      String(location.pathname || "").toLowerCase().includes("/photos/") ||
      !!marker?.closest?.('div[data-pagelet*="MediaViewer"], div[data-pagelet*="Photo"]') ||
      !!markedRoot?.closest?.('div[data-pagelet*="MediaViewer"], div[data-pagelet*="Photo"]');

    if (/[?&]set=pcb\./i.test(location.search || "")) {
      const photoMatch = location.search.match(/[?&]fbid=(\d{8,})/i) || location.pathname.match(/\/photos\/[^/?#]+\/(\d{8,})/i);
      if (photoMatch) {
        return {
          feedbackID: btoa(`feedback:${photoMatch[1]}`),
          postID: photoMatch[1],
          score: 4500,
          source: "multi-photo-attachment-fbid"
        };
      }
    }

    function decodeFeedbackPostID(value) {
      if (typeof value !== "string" || !value) return "";
      try {
        const raw = value.startsWith("feedback:") ? value : null;
        if (raw) {
          const token = raw.slice("feedback:".length);
          const numbers = token.split(/[^0-9]+/).filter(s => /^\d{6,}$/.test(s));
          return numbers.length > 0 ? numbers[numbers.length - 1] : token;
        }

        const padded = value + "=".repeat((4 - (value.length % 4)) % 4);
        const decoded = atob(padded.replace(/-/g, "+").replace(/_/g, "/"));
        if (!decoded.startsWith("feedback:")) return "";

        const token = decoded.slice("feedback:".length);
        const numbers = token.split(/[^0-9]+/).filter(s => /^\d{6,}$/.test(s));
        return numbers.length > 0 ? numbers[numbers.length - 1] : token;
      } catch (_) {
        return "";
      }
    }

    function decodeStoryOpaquePostID(value) {
      if (typeof value !== "string" || !value) return "";
      if (value.startsWith("UzpfSUFS") || value.startsWith("UzpfSUZT")) return "";

      try {
        const padded =
          value + "=".repeat((4 - (value.length % 4)) % 4);

        const decoded = atob(
          padded.replace(/-/g, "+").replace(/_/g, "/")
        );
        if (decoded.startsWith("IFS:") || decoded.startsWith("IAS:")) return "";

        const numbers = decoded.split(/[^0-9]+/).filter(s => /^\d{6,}$/.test(s));
        if (numbers.length > 0) {
          return numbers[numbers.length - 1];
        }
        return "";
      } catch (_) {
        return "";
      }
    }

    function correlateExpectedReel(value, score, source) {
      if (
        !expectedReelID ||
        !value ||
        typeof value !== "object" ||
        Array.isArray(value)
      ) {
        return;
      }

      const videoIDs = [
        value?.associated_video?.id,
        value?.video?.id,
        value?.media?.id,
        value?.video_id,
        value?.videoID
      ]
        .filter(Boolean)
        .map(String);

      const urls = [
        value?.url,
        value?.permalink_url,
        value?.comet_permalink_url,
        value?.shareable_from_perspective_of_feed_ufi?.url
      ].filter(v => typeof v === "string");

      const reelURLMatch =
        urls.some(url =>
          new RegExp(`/reel/${expectedReelID}(?:[/?#]|$)`).test(url) ||
          new RegExp(`/reels/${expectedReelID}(?:[/?#]|$)`).test(url)
        );

      const videoIDMatch =
        videoIDs.includes(expectedReelID);

      if (!reelURLMatch && !videoIDMatch) return;

      const possibleFeedbackIDs = [
        value?.feedback?.id,
        value?.feedback?.__ref,
        typeof value?.feedback === "string" ? value.feedback : null,
        value?.feedback_context
          ?.feedback_target_with_context
          ?.id,
        value?.comet_ufi_summary_and_actions_renderer
          ?.feedback
          ?.id
      ].filter(v => typeof v === "string" && (v.startsWith("ZmVlZGJhY2s6") || v.startsWith("feedback:")));

      for (const feedbackID of possibleFeedbackIDs) {
        const postID = decodeFeedbackPostID(feedbackID);
        if (!postID) continue;

        candidates.push({
          feedbackID: feedbackID.startsWith("feedback:") ? btoa(feedbackID) : feedbackID,
          postID,
          permalink:
            urls.find(url =>
              new RegExp(`/reel/${expectedReelID}(?:[/?#]|$)`).test(url)
            ) || location.href,
          score: score + 100000,
          source: `${source}:expected-reel-feedback`,
          exactExpectedReel: true
        });

        return;
      }

      // During Feed -> full-screen Reel SPA navigation, Facebook may NOT expose
      // feedback.id or subscription_target_id yet. The diagnostic capture
      // showed that it DOES expose an opaque Story ID on the object tied to
      // the current Reel URL.
      //
      // Decode that exact Story ID to recover the outer post ID instead of
      // waiting for a hard refresh.
      const possibleStoryIDs = [
        value?.id,
        value?.story?.id,
        value?.shareable_from_perspective_of_feed_ufi?.id
      ].filter(v => typeof v === "string");

      for (const storyID of possibleStoryIDs) {
        const postID =
          decodeStoryOpaquePostID(storyID);

        if (!postID) continue;

        candidates.push({
          feedbackID: btoa(`feedback:${postID}`),
          postID,
          permalink:
            urls.find(url =>
              new RegExp(`/reel/${expectedReelID}(?:[/?#]|$)`).test(url)
            ) || location.href,
          score: score + 95000,
          source: `${source}:expected-reel-story-id`,
          exactExpectedReel: true
        });

        return;
      }

      const possiblePostIDs = [
        value?.subscription_target_id,
        value?.post_id,
        value?.top_level_post_id,
        value?.feedback?.subscription_target_id,
        value?.feedback_context
          ?.feedback_target_with_context
          ?.subscription_target_id
      ]
        .filter(Boolean)
        .map(String)
        .filter(id => /^\d{8,}$/.test(id));

      if (possiblePostIDs.length) {
        const postID = possiblePostIDs[0];

        candidates.push({
          feedbackID: btoa(`feedback:${postID}`),
          postID,
          permalink: location.href,
          score: score + 90000,
          source: `${source}:expected-reel-post`,
          exactExpectedReel: true
        });
      }
    }

    function feedbackFromString(value, score, source) {
      if (typeof value !== "string") return;

      // 1. Base64 feedback string (e.g. "ZmVlZGJhY2s6...")
      const base64Matches = value.match(/ZmVlZGJhY2s6[0-9A-Za-z+/=_-]{8,}/g) || [];
      for (const raw of base64Matches) {
        try {
          const padded =
            raw + "=".repeat((4 - (raw.length % 4)) % 4);

          const decoded = atob(padded.replace(/-/g, "+").replace(/_/g, "/"));
          const m = decoded.match(/^feedback:([0-9_]{8,}|[0-9A-Za-z_-]{8,})$/);

          if (!m) continue;

          const rawToken = m[1];
          const postID = rawToken.includes("_") ? rawToken.split("_").pop() : rawToken;

          const key = `feedback:${rawToken}`;
          if (seenCandidateKeys.has(key)) continue;
          seenCandidateKeys.add(key);

          const isExactReel = Boolean(expectedReelID && (String(postID) === String(expectedReelID)));

          candidates.push({
            feedbackID: btoa(`feedback:${rawToken}`),
            postID,
            score: score + 120,
            source: `${source}:relay-feedback`,
            exactExpectedReel: isExactReel
          });
        } catch (_) {}
      }

      // 2. Unencoded feedback string (e.g. "feedback:122269391444271092_122105081559199267")
      const plainMatches = value.match(/feedback:([0-9_]{8,}|[0-9A-Za-z_-]{8,})/g) || [];
      for (const raw of plainMatches) {
        const rawToken = raw.slice("feedback:".length);
        const postID = rawToken.includes("_") ? rawToken.split("_").pop() : rawToken;
        const key = `feedback:${rawToken}`;
        if (seenCandidateKeys.has(key)) continue;
        seenCandidateKeys.add(key);

        const isExactReel = Boolean(expectedReelID && (String(postID) === String(expectedReelID)));

        candidates.push({
          feedbackID: btoa(`feedback:${rawToken}`),
          postID,
          score: score + 120,
          source: `${source}:plain-feedback`,
          exactExpectedReel: isExactReel
        });
      }
    }

    function postFromURL(value, score, source) {
      if (typeof value !== "string") return;

      // Exclude avatar sets
      if (/[?&]set=(?:ecbf\.|p\.|pb\.)/i.test(value)) return;

      // A cold feed card can expose the outer pfbid/share permalink in an
      // event-handler prop before Relay exposes its feedback object. Preserve
      // that exact outer URL so content.js can resolve it from fresh HTML.
      if (/\/(?:posts|permalink)\/pfbid[0-9A-Za-z]+(?:[/?#]|$)|\/share\/[pvr]\/[0-9A-Za-z_-]+/i.test(value)) {
        let permalink = value;
        try {
          const url = new URL(value, location.href);
          url.hash = "";
          url.search = "";
          permalink = url.href;
        } catch (_) {}
        const previous = permalinkHints.get(permalink);
        if (!previous || score > previous.score) {
          permalinkHints.set(permalink, { permalink, score, source });
        }
      }

      const storyMatch = value.match(/\/stories\/(?:\d+|[0-9A-Za-z_.-]+)\/([^/?#]+)/i);
      if (storyMatch) {
        const opaquePostID = decodeStoryOpaquePostID(storyMatch[1]);
        if (opaquePostID) {
          const key = `post:${opaquePostID}`;
          if (!seenCandidateKeys.has(key)) {
            seenCandidateKeys.add(key);
            const isExactReel = Boolean(expectedReelID && (String(opaquePostID) === String(expectedReelID)));
            candidates.push({
              feedbackID: btoa(`feedback:${opaquePostID}`),
              postID: opaquePostID,
              permalink: value,
              score: score - 200,
              source: `${source}:story-opaque-url`,
              exactExpectedReel: isExactReel
            });
          }
        }
      }

      let m =
        value.match(/\/groups\/[^/?#]+\/posts\/(\d{8,})(?:[/?#]|$)/i) ||
        value.match(/\/groups\/[^/?#]+\/permalink\/(\d{8,})(?:[/?#]|$)/i) ||
        value.match(/\/posts\/(\d{8,})(?:[/?#]|$)/i) ||
        value.match(/\/permalink\/(\d{8,})(?:[/?#]|$)/i) ||
        value.match(/[?&]story_fbid=(\d{8,})/i) ||
        value.match(/\/watch\/?\?[^#]*v=(\d{6,})/i) ||
        value.match(/\/watch\?v=(\d{6,})/i) ||
        value.match(/\/videos\/(\d{6,})/i) ||
        value.match(/\/reels?\/(\d{6,})/i);

      if (!m) return;

      const postID = m[1];
      const key = `post:${postID}`;
      if (seenCandidateKeys.has(key)) return;
      seenCandidateKeys.add(key);

      const isExactReel = Boolean(expectedReelID && (String(postID) === String(expectedReelID)));

      candidates.push({
        feedbackID: btoa(`feedback:${postID}`),
        postID,
        permalink: value,
        score,
        source,
        exactExpectedReel: isExactReel
      });
    }

    function numericPostCandidate(value, keyHint, score, source) {
      const key = String(keyHint || "");
      if (!/^(?:post_?id|postID|story_fbid|top_level_post_id|share_fbid|video_?id|videoID|reel_?id|reelID|target_id|entity_id|photo_id|fbid|legacy_fbid|id)$/i.test(key)) {
        return;
      }

      const id = String(value ?? "");
      if (!/^\d{6,}$/.test(id)) return;

      const candidateKey = `post:${id}`;
      if (seenCandidateKeys.has(candidateKey)) return;
      seenCandidateKeys.add(candidateKey);

      const isExactReel = Boolean(expectedReelID && (String(id) === String(expectedReelID)));

      candidates.push({
        feedbackID: btoa(`feedback:${id}`),
        postID: id,
        score,
        source,
        exactExpectedReel: isExactReel
      });
    }

    const skipKeys = new Set([
      "return",
      "child",
      "sibling",
      "alternate",
      "stateNode",
      "_debugOwner",
      "_debugInfo",
      "_debugStack",
      "dependencies",
      "updateQueue"
    ]);
    const sharedScanState = {
      seen: new WeakSet(),
      visited: 0,
      maxVisited: expectedReelID ? 18000 : 10000
    };

    function scanObject(value, score, source, depth = 0, keyHint = "", state = null) {
      if (!state) state = sharedScanState;

      if (state.visited >= state.maxVisited || depth > 24 || outOfResolveBudget()) return;

      // CRITICAL: When scanning an outer post card, do NOT descend into attached_story / attached_story_context.
      // That contains the embedded original post (e.g. 500 shares) which would override the outer reshare (e.g. 4 shares).
      if (
        keyHint &&
        /(?:^|\.)attached_story(?:_context)?(?:$|\.|\[)/i.test(keyHint)
      ) {
        return;
      }

      // The clicked Share action belongs to the OUTER story. Generic media and
      // attachment branches often contain the original post of a reshare under
      // names other than attached_story. Do not let those descendants supply
      // the modal target for an ordinary scoped post. Dedicated media-viewer
      // and Reel resolution still scan their media branches.
      if (
        scopedPost &&
        !isPhotoOrMediaViewer &&
        keyHint &&
        /(?:attachment|media|associated_video|creation_story|original_story|shared_story)/i.test(keyHint)
      ) {
        return;
      }

      if (typeof value === "string") {
        if (expectedReelID && value.startsWith("UzpfS")) {
          const opaquePostID = decodeStoryOpaquePostID(value);
          if (opaquePostID) {
            numericPostCandidate(opaquePostID, "post_id", score - 500 - depth * 2, `${source}:opaque-story-id`);
          }
        }
        feedbackFromString(value, score + 1500 - depth * 2, source);
        postFromURL(value, score - 40 - depth * 2, source);
        numericPostCandidate(value, keyHint, score - 60 - depth * 2, source);
        return;
      }

      if (typeof value === "number" || typeof value === "bigint") {
        numericPostCandidate(value, keyHint, score - 60 - depth * 2, source);
        return;
      }

      if (typeof value !== "object" || value === null) return;
      if (state.seen.has(value)) return;
      state.seen.add(value);
      state.visited++;

      // Ignore non-post entity IDs (Users, Pages, Groups, Audio, Attachments, Message buckets)
      const nonPostTypes = new Set([
        "User",
        "Page",
        "Group",
        "Community",
        "Event",
        "Profile",
        "Fundraiser",
        "DirectMessageThreadBucket",
        "Actor",
        "ProfilePicture",
        "StoryCardSeenState",
        "AudioSettings",
        "MusicTrack",
        "ExternalUrl",
        "Hashtag",
        "PrivacyScope",
        "EntityAtRange",
        "TextWithEntities",
        "GHLMockedFooterFields",
        "MMEMessengerActionLink",
        "ExternalWebLink",
        "StoryAttachment",
        "SearchRenderable",
        "SearchRichPostRenderingStrategy"
      ]);
      if (nonPostTypes.has(value?.__typename)) {
        // Still scan children (e.g. first_story_to_show) but don't treat value.id as a post ID
      } else {
        // 0. Direct ID on value itself (when value is the Feedback / Story Relay node)
        if (typeof value?.id === "string") {
          if (value.id.startsWith("ZmVlZGJhY2s6")) {
            feedbackFromString(value.id, score + 4500 - depth * 2, `${source}:direct-node-id`);
          } else if (expectedReelID && value.id.startsWith("UzpfS")) {
            const opaquePostID = decodeStoryOpaquePostID(value.id);
            if (opaquePostID) {
              numericPostCandidate(opaquePostID, "post_id", score - 500 - depth * 2, `${source}:opaque-node-id`);
            }
          } else if (/^\d{6,}$/.test(value.id)) {
            numericPostCandidate(value.id, keyHint || "id", score + 1800 - depth * 2, `${source}:node-numeric-id`);
          }
        }
      }

      // Resolve Relay __ref pointers if available
      if (typeof value?.__ref === "string" && state.relayRecords) {
        const referenced = state.relayRecords[value.__ref];
        if (referenced && !state.seen.has(referenced)) {
          scanObject(referenced, score + 50, `${source}->${value.__ref}`, depth + 1, keyHint, state);
        }
      }

      const isProfileOrActorKey =
        /actor|user|profile|author|viewer|owner|commenter/i.test(keyHint);

      // 1. Direct feedback objects / IDs (HIGHEST PRIORITY)
      const postFeedbackIDs = [
        value?.feedback?.__ref,
        value?.feedback?.id,
        value?.feedback_target_with_context?.__ref,
        value?.feedback_target_with_context?.id,
        value?.feedback_target_with_context?.feedback?.__ref,
        value?.feedback_target_with_context?.feedback?.id,
        value?.comet_photo_attachment?.photo?.feedback?.__ref,
        value?.comet_photo_attachment?.photo?.feedback?.id,
        value?.action?.feedback?.__ref,
        value?.action?.feedback?.id,
        value?.action?.feedback_target_with_context?.id,
        value?.node?.feedback?.__ref,
        value?.node?.feedback?.id,
        value?.unit?.feedback?.__ref,
        value?.unit?.feedback?.id
      ].filter(v => typeof v === "string");

      for (const fid of postFeedbackIDs) {
        feedbackFromString(fid, score + 4500 - depth * 2, `${source}:direct-feedback-prop`);
      }

      if (!isProfileOrActorKey && (!scopedPost || isPhotoOrMediaViewer)) {
        const videoFeedbackIDs = [
          value?.associated_video?.feedback?.__ref,
          value?.associated_video?.feedback?.id,
          value?.video?.feedback?.__ref,
          value?.video?.feedback?.id,
          value?.short_form_video_context?.video?.feedback?.__ref,
          value?.short_form_video_context?.video?.feedback?.id,
          value?.creation_story?.feedback?.__ref,
          value?.creation_story?.feedback?.id
        ].filter(v => typeof v === "string");

        for (const fid of videoFeedbackIDs) {
          feedbackFromString(fid, score + 4800 - depth * 2, `${source}:video-feedback-prop`);
        }

        const videoIDs = [
          value?.associated_video?.id,
          value?.video?.id,
          value?.short_form_video_context?.video?.id,
          value?.short_form_video_context?.playback_video?.id,
          value?.reel?.id,
          value?.reel?.video?.id,
          value?.reel_id,
          value?.reelId,
          value?.reelID,
          value?.video_id,
          value?.videoId,
          value?.videoID
        ].filter(Boolean).map(String).filter(id => /^\d{6,}$/.test(id));

        for (const vid of videoIDs) {
          numericPostCandidate(vid, "video_id", score + 3100 - depth * 2, `${source}:video-id`);
        }
      }

      // 2. Story Post ID (HIGHEST PRIORITY for reshares query)
      const storyPostIDs = [
        value?.post_id,
        value?.postId,
        value?.story?.post_id,
        value?.story?.postId,
        value?.top_level_post_id,
        value?.story?.top_level_post_id,
        value?.story_fbid,
        value?.story_id,
        value?.storyId,
        value?.comment_post_fbid
      ].filter(Boolean).map(String).filter(id => /^\d{6,}$/.test(id));

      for (const pid of storyPostIDs) {
        numericPostCandidate(pid, "post_id", score + 3500 - depth * 2, `${source}:story-post-id`);
      }

      // 3. Check for media feedback targets
      if (!isProfileOrActorKey && (!scopedPost || isPhotoOrMediaViewer)) {
        const mediaFeedbackIDs = [
          value?.attachments?.[0]?.media?.feedback?.__ref,
          value?.attachments?.[0]?.media?.feedback?.id,
          value?.attachment?.media?.feedback?.__ref,
          value?.attachment?.media?.feedback?.id,
          value?.media?.feedback?.__ref,
          value?.media?.feedback?.id
        ].filter(v => typeof v === "string");

        const mediaScoreBonus = isPhotoOrMediaViewer ? 3500 : 500;
        for (const fid of mediaFeedbackIDs) {
          feedbackFromString(fid, score + mediaScoreBonus - depth * 2, `${source}:media-feedback-prop`);
        }

        const mediaIDs = [
          value?.attachments?.[0]?.media?.id,
          value?.attachment?.media?.id
        ].filter(Boolean).map(String).filter(id => /^\d{8,}$/.test(id));

        const mediaIdScoreBonus = isPhotoOrMediaViewer ? 3200 : 400;
        for (const mid of mediaIDs) {
          numericPostCandidate(mid, "fbid", score + mediaIdScoreBonus - depth * 2, `${source}:media-id`);
        }
      }

      correlateExpectedReel(
        value,
        score - depth * 2,
        source
      );

      if (Array.isArray(value)) {
        const limit = Math.min(value.length, 120);
        for (let i = 0; i < limit; i++) {
          scanObject(
            value[i],
            score,
            source,
            depth + 1,
            keyHint,
            state
          );
        }
        return;
      }

      const entries = Object.entries(value);
      const limit = Math.min(entries.length, 120);

      for (let i = 0; i < limit; i++) {
        const [key, child] = entries[i];
        if (skipKeys.has(key)) continue;
        if (/^(?:on[A-Z]|ref)$/i.test(key)) continue;

        scanObject(
          child,
          score,
          source,
          depth + 1,
          key,
          state
        );
      }
    }

    function scanElement(el, baseScore, label) {
      if (!(el instanceof Element)) return;
      if (outOfResolveBudget()) return;
      if (scopedPost && !localRoot.contains(el)) return;
      if (el.closest?.('[data-ad-rendering-role="attached_story"]')) return;

      for (const attr of el.getAttributeNames()) {
        const value = el.getAttribute(attr) || "";
        feedbackFromString(value, baseScore, `${label}:attr:${attr}`);
      }

      const ownKeys = Object.getOwnPropertyNames(el);

      for (const key of ownKeys) {
        if (outOfResolveBudget()) break;
        if (
          !key.startsWith("__reactProps$") &&
          !key.startsWith("__reactFiber$") &&
          !key.startsWith("__reactInternalInstance$")
        ) {
          continue;
        }

        let value;
        try {
          value = el[key];
        } catch (_) {
          continue;
        }

        if (key.startsWith("__reactFiber$") || key.startsWith("__reactInternalInstance$")) {
          // Ascend Fiber tree using .return to find parent Story / FeedUnit / Media component props!
          let curFiber = value;
          for (let fDepth = 0; curFiber && fDepth < 60; fDepth++, curFiber = curFiber.return) {
            if (scopedPost && curFiber.stateNode instanceof Element && !localRoot.contains(curFiber.stateNode)) break;
            // The root host's parent Fiber can own the entire timeline.
            if (scopedPost && fDepth > 0 && el === localRoot) break;
            scanObject(
              curFiber.memoizedProps,
              baseScore - fDepth * 2,
              `${label}:fiber-up-${fDepth}:props`
            );
            scanObject(
              curFiber.pendingProps,
              baseScore - 5 - fDepth * 2,
              `${label}:fiber-up-${fDepth}:pending`
            );
            scanObject(
              curFiber.memoizedState,
              baseScore - 20 - fDepth * 2,
              `${label}:fiber-up-${fDepth}:state`
            );
            if (scopedPost && curFiber.stateNode === localRoot) break;
          }
        } else {
          scanObject(
            value,
            baseScore,
            `${label}:reactProps`
          );
        }
      }
    }

    const anchors = [];
    if (marker) anchors.push(marker);
    if (markedRoot && !anchors.includes(markedRoot)) anchors.push(markedRoot);

    const effectiveMarker =
      (marker?.getAttribute?.("data-ad-rendering-role") === "share_button" ? marker : null) ||
      marker?.querySelector?.('[data-ad-rendering-role="share_button"]') ||
      marker?.parentElement?.querySelector?.('[data-ad-rendering-role="share_button"]') ||
      marker?.parentElement?.parentElement?.querySelector?.('[data-ad-rendering-role="share_button"]') ||
      markedRoot?.querySelector?.('[data-ad-rendering-role="share_button"]') ||
      marker;

    // Exact marker + its ancestor chain gets the highest score.
    if (effectiveMarker) {
      let cur = effectiveMarker;
      for (let depth = 0; cur && depth < 24 && !outOfResolveBudget(); depth++, cur = cur.parentElement) {
        if (scopedPost && !localRoot.contains(cur)) break;
        scanElement(cur, 1200 - depth * 15, `marker-up-${depth}`);
      }

      // Also scan native sibling buttons (Like, Comment, Share) in the same action row
      if (effectiveMarker.parentElement) {
        for (const sibling of effectiveMarker.parentElement.children) {
          if (sibling !== effectiveMarker && sibling instanceof Element) {
            scanElement(sibling, 1180, "marker-sibling");
          }
        }
      }
    }

    // Also inspect the marked content-script root and the nearest article/container.
    if (markedRoot) {
      scanElement(markedRoot, 1080, "marked-root");
    }

    function findEnclosingCard(startEl) {
      let cur = startEl?.parentElement;
      let bestCandidate = null;
      for (let i = 0; cur && i < 35; i++, cur = cur.parentElement) {
        if (!(cur instanceof HTMLElement)) continue;
        if (scopedPost && !localRoot.contains(cur)) break;
        if (cur.matches?.('body, html, #page, #mount_0_0, [role="main"]')) break;
        
        // Don't climb into the entire feed list
        const shareCount = cur.querySelectorAll('[data-ad-rendering-role="share_button"], .fbvr-action').length;
        if (shareCount > 2) break;

        const links = cur.querySelectorAll("a[href]:not([href='#'])");
        const r = cur.getBoundingClientRect();
        
        // A real post card must contain links (author, post, comments) and be at least 80px tall
        if (links.length >= 1 && r.width >= 180 && r.height >= 80) {
          bestCandidate = cur;
          if (cur.getAttribute?.('role') === 'article' || cur.querySelector?.('h2, h3, h4, strong, a[role="link"]')) {
            return cur;
          }
        }
      }
      return bestCandidate;
    }

    const container = scopedPost ? localRoot :
      effectiveMarker?.closest?.('[role="article"], [data-pagelet*="FeedUnit"], [data-pagelet*="ProfileTimeline"], [data-pagelet*="Timeline"], [data-pagelet*="Story"], [data-pagelet*="MediaViewer"], [data-pagelet*="Photo"], [data-pagelet*="Feedback"]') ||
      markedRoot?.closest?.('[role="article"], [data-pagelet*="FeedUnit"], [data-pagelet*="ProfileTimeline"], [data-pagelet*="Timeline"], [data-pagelet*="Story"], [data-pagelet*="MediaViewer"], [data-pagelet*="Photo"], [data-pagelet*="Feedback"]') ||
      findEnclosingCard(markedRoot || effectiveMarker) ||
      markedRoot ||
      effectiveMarker?.parentElement ||
      document.body;

    function scanRelayStore(containerEl) {
      try {
        let env = null;
        if (typeof window.require === "function") {
          try {
            env = window.require("CometRelayEnvironment");
          } catch (_) {}
        }
        if (!env) return;

        const store = typeof env.getStore === "function" ? env.getStore() : (env._store || env.store);
        if (!store) return;
        const source = typeof store.getSource === "function" ? store.getSource() : (store._source || store.source);
        if (!source) return;
        const records = source._records || (source.toJSON ? source.toJSON() : source);
        if (!records || typeof records !== "object") return;

        // Climb up to find the full enclosing post card (which contains author links, text, and media)
        let cardEl = scopedPost ? localRoot : (findEnclosingCard(effectiveMarker || marker || markedRoot) || containerEl || marker || markedRoot);
        for (let i = 0; !scopedPost && cardEl && i < 25; i++) {
          const links = cardEl.querySelectorAll("a[href]:not([href='#'])");
          if (links.length >= 1 && cardEl.getBoundingClientRect().height >= 80) {
            break;
          }
          if (!cardEl.parentElement || cardEl.parentElement === document.body) break;
          cardEl = cardEl.parentElement;
        }

        // Avoid cloneNode(true) + innerHTML on comment-heavy posts. That copies
        // the entire card synchronously and can itself make Facebook unresponsive.
        const cardIdentityNodes = cardEl
          ? [...cardEl.querySelectorAll('a[href], [data-ft], [data-testid], [id]')]
              .filter(node => !node.closest('[data-ad-rendering-role="attached_story"]'))
              .slice(0, 300)
          : [];
        const cardLinks = cardIdentityNodes
          .map(node => node.href || "")
          .filter(Boolean);
        const rootAttributes = cardEl
          ? cardEl.getAttributeNames().map(name => cardEl.getAttribute(name) || "").join(" ")
          : "";
        const cardHTML = `${rootAttributes} ${cardIdentityNodes
          .map(node => node.outerHTML || "")
          .join(" ")}`;
        function getStoryFeedbackID(r) {
          if (!r) return "";
          if (typeof r.feedback === "string") return r.feedback;
          if (typeof r.feedback?.__ref === "string") {
            const referencedFeedback = records[r.feedback.__ref];
            return referencedFeedback?.id || referencedFeedback?.__id || r.feedback.__ref;
          }
          if (typeof r.feedback?.id === "string") return r.feedback.id;
          return "";
        }

        const cardMediaIDs = new Set();
        for (const href of cardLinks) {
          const mediaID = (
            href.match(/[?&]fbid=(\d{8,})/i) ||
            href.match(/[?&]v=(\d{8,})/i) ||
            href.match(/\/videos\/(\d{8,})/i) ||
            []
          )[1];
          if (mediaID) cardMediaIDs.add(mediaID);
        }

        function attachedStoryContainsCardMedia(root) {
          if (!root || !cardMediaIDs.size) return false;
          const seen = new WeakSet();
          let visited = 0;
          function walk(value, insideAttached = false, depth = 0) {
            if (depth > 20 || visited >= 1000 || value === null || value === undefined) return false;
            if (typeof value === "string" || typeof value === "number") {
              return insideAttached && cardMediaIDs.has(String(value));
            }
            if (typeof value !== "object" || seen.has(value)) return false;
            seen.add(value);
            visited++;
            if (insideAttached && typeof value.__ref === "string" && records[value.__ref]) {
              if (walk(records[value.__ref], true, depth + 1)) return true;
            }
            for (const [key, child] of Object.entries(value)) {
              const childInside = insideAttached || /attached_story|shared_story/i.test(key);
              if (walk(child, childInside, depth + 1)) return true;
            }
            return false;
          }
          return walk(root);
        }

        // Active SERP Connection Detection (handles filter switches e.g. "Posts you've seen" vs unfiltered)
        let activeSerpConnPrefix = "";
        try {
          const root = records["client:root"] || {};
          const serpKeys = Object.keys(root).filter(k => k.startsWith("search_serp_relay"));
          if (serpKeys.length > 0) {
            const hasFilters = location.search.includes("filters=");
            const activeKey = (hasFilters ? serpKeys.find(k => !k.includes('"filters":[]')) : serpKeys.find(k => k.includes('"filters":[]'))) || serpKeys[serpKeys.length - 1];
            const serpRef = root[activeKey]?.__ref;
            const serp = serpRef ? records[serpRef] : null;
            activeSerpConnPrefix = serp?.["results(first:5)"]?.__ref || serp?.["results(first:5)"]?.__id || "";
          }
        } catch (_) { }

        function decodeStoryOpaque(id) {
          try {
            const raw = id.replace(/^UzpfS/i, "");
            const padded = raw + "===".slice((raw.length + 3) % 4);
            return atob(padded);
          } catch (_) { return ""; }
        }

        const relayScanState = {
          seen: new WeakSet(),
          visited: 0,
          maxVisited: expectedReelID ? 12000 : 7000,
          relayRecords: records
        };
        const recordIDs = Object.keys(records);
        for (let recordIndex = 0; recordIndex < recordIDs.length; recordIndex++) {
          if (outOfResolveBudget()) break;
          const recordID = recordIDs[recordIndex];
          const rec = records[recordID];
          if (!rec || typeof rec !== "object") continue;

          let matchScore = 0;
          let isTargetMatch = false;

          // Check if this record is a Story or Search Click Model
          const storyNode = rec.__typename === "Story" ? rec : (rec.story?.__ref ? records[rec.story.__ref] : null);
          const feedbackId = getStoryFeedbackID(storyNode || rec);
          const storyId = storyNode?.id || (rec.__typename === "Story" ? recordID : null);
          const decodedStory = storyId ? decodeStoryOpaque(storyId) : "";

          // English cold-feed cards may omit the outer timestamp permalink.
          // Correlate the visible photo/video with a wrapper Story whose
          // attached_story contains that media, then use the WRAPPER feedback.
          if (feedbackId && storyNode && attachedStoryContainsCardMedia(storyNode)) {
            feedbackFromString(
              feedbackId,
              150000,
              `relay-attached-story-media:${recordID}`
            );
            isTargetMatch = true;
            matchScore += 80000;
          }

          // 2. Direct Story ID or Decoded ID match in Card links / Card HTML
          if (storyId && typeof storyId === "string") {
            if (cardLinks.some(h => h.includes(storyId)) || cardHTML.includes(storyId)) {
              matchScore += 60000;
              isTargetMatch = true;
            }
            const decoded = decodeStoryOpaquePostID(storyId);
            if (decoded && (cardLinks.some(h => h.includes(decoded)) || cardHTML.includes(decoded))) {
              matchScore += 55000;
              isTargetMatch = true;
            }
          }

          // 3. Photo / Post FBID match in Card links
          for (const h of cardLinks) {
            const fbid = (h.match(/[?&]fbid=(\d+)/) || h.match(/\/posts\/(\d+)/) || h.match(/story_fbid=(\d+)/) || [])[1];
            if (fbid && decodedStory.includes(fbid)) {
              matchScore += 55000;
              isTargetMatch = true;
              break;
            }
          }

          // 4. Video ID / Reel ID match inside Card links or Card HTML
          const vid = (storyNode?.video_id) || (rec.video_id) || (recordID.includes(":VK:") ? recordID.split(":VK:").pop() : null);
          if (vid && /^\d{6,}$/.test(vid)) {
            if (cardLinks.some(h => h.includes(vid)) || cardHTML.includes(vid)) {
              matchScore += 50000;
              isTargetMatch = true;
            }
          }

          // 5. Search Result Click Model Logging ID match
          if (rec.logging_model?.tapped_result_id) {
            const tappedId = rec.logging_model.tapped_result_id;
            if (cardLinks.some(h => h.includes(tappedId)) || cardHTML.includes(tappedId)) {
              matchScore += 45000;
              isTargetMatch = true;
            }
          }

          // 7. Exact match for current or expected Reel ID (e.g. /reel/1296222215733214)
          const currentReelID = expectedReelID || (location.pathname.match(/\/reels?\/(\d+)/i) || [])[1];
          if (currentReelID) {
            if (
              recordID === currentReelID ||
              (typeof rec.id === "string" && rec.id.includes(currentReelID)) ||
              (rec.video_id && String(rec.video_id) === currentReelID) ||
              (rec.__typename === "Story" && typeof recordID === "string" && recordID.includes(currentReelID))
            ) {
              matchScore += 50000;
              isTargetMatch = true;
            }
          }

          // 8. Active SERP Query bonus (applies ONLY if this record actually matched this card)
          if (isTargetMatch && activeSerpConnPrefix) {
            const isActiveSerpRecord = recordID.startsWith(activeSerpConnPrefix) || (storyNode && Object.keys(records).some(k => k.startsWith(activeSerpConnPrefix) && records[k]?.story?.__ref === (storyNode.id || recordID)));
            if (isActiveSerpRecord) {
              matchScore += 25000;
            }
          }

          if (isTargetMatch) {
            if (feedbackId) {
              feedbackFromString(feedbackId, 50000 + matchScore, `relay-story-feedback:${recordID}`);
            }
          }

          if (isTargetMatch || expectedReelID) {
            if (rec.__typename === "Feedback" && (rec.id || rec.__id)) {
              feedbackFromString(rec.id || rec.__id, 45000 + matchScore, `relay-feedback-node:${recordID}`);
            }
            scanObject(storyNode || rec, matchScore - 5000, `relay-store:${recordID}`, 0, "", relayScanState);
          }
        }
      } catch (err) {
        DEBUG && console.debug("[FBVR] scanRelayStore error", err);
      }
    }

    if (container) {
      if (!candidates.length && !outOfResolveBudget()) {
        scanRelayStore(container);
      }

      if (!candidates.length) scanElement(container, 1100, "container");

      // Cold feed/profile cards often keep the outer pfbid navigation record
      // on a header/link descendant while the visible DOM href still points
      // to the embedded photo. Inspect identity-bearing controls first; a
      // generic document-order scan can spend its entire budget on media and
      // comment descendants before it reaches the header component.
      if (!candidates.length && !outOfResolveBudget()) {
        const identityNodes = container.querySelectorAll(
          '[data-ad-rendering-role="story_header"], ' +
          '[data-ad-rendering-role="profile_name"], ' +
          'a[href], [role="link"]'
        );
        const limit = Math.min(identityNodes.length, 260);
        for (let i = 0; i < limit && !outOfResolveBudget(); i++) {
          const el = identityNodes[i];
          if (el.closest?.('[data-ad-rendering-role="attached_story"]')) continue;
          scanElement(el, 1800 - i, `identity-node-${i}`);
          if (candidates.length) break;
        }
      }

      if (!candidates.length && !outOfResolveBudget()) {
        const nodes = container.querySelectorAll("*");
        const limit = Math.min(nodes.length, 500);

        for (let i = 0; i < limit && !outOfResolveBudget(); i++) {
          const el = nodes[i];
          const ownKeys = Object.getOwnPropertyNames(el);

          if (
            ownKeys.some(key =>
              key.startsWith("__reactProps$") ||
              key.startsWith("__reactFiber$") ||
              key.startsWith("__reactInternalInstance$")
            )
          ) {
            scanElement(el, 900, `container-child-${i}`);
          }
        }
      }

    }

    if (!scopedPost && isPhotoOrMediaViewer) {
      const viewerDialogs = document.querySelectorAll('[role="dialog"], [data-pagelet*="MediaViewer"], [data-pagelet*="Photo"], [data-pagelet*="Feedback"]');
      for (let i = 0; i < viewerDialogs.length; i++) {
        scanElement(viewerDialogs[i], 1200, `media-dialog-${i}`);
        const nodes = viewerDialogs[i].querySelectorAll("*");
        const limit = Math.min(nodes.length, 1500);
        for (let j = 0; j < limit; j++) {
          const el = nodes[j];
          const ownKeys = Object.getOwnPropertyNames(el);
          if (ownKeys.some(k => k.startsWith("__reactProps$") || k.startsWith("__reactFiber$") || k.startsWith("__reactInternalInstance$"))) {
            scanElement(el, 1100, `media-dialog-child-${i}-${j}`);
          }
        }
      }
    }

    // When a Reel is opened from Feed through SPA navigation, the current
    // Reel's React data can live on descendants of the full-screen viewer while
    // the old Feed article stays mounted behind it.
    if (expectedReelID && markedRoot) {
      const nodes = markedRoot.querySelectorAll("*");
      const limit = Math.min(nodes.length, 1400);

      for (let i = 0; i < limit; i++) {
        const el = nodes[i];
        const ownKeys = Object.getOwnPropertyNames(el);

        if (
          ownKeys.some(key =>
            key.startsWith("__reactProps$") ||
            key.startsWith("__reactFiber$") ||
            key.startsWith("__reactInternalInstance$")
          )
        ) {
          scanElement(
            el,
            1450,
            `spa-reel-child-${i}`
          );
        }
      }
    }

    // SPA-OPENED FULL-SCREEN REEL
    if (expectedReelID) {
      const allNodes = document.querySelectorAll("*");
      const globalLimit = Math.min(allNodes.length, 12000);
      let reactBearingNodes = 0;

      for (let i = 0; i < globalLimit; i++) {
        const el = allNodes[i];
        const ownKeys = Object.getOwnPropertyNames(el);

        if (
          !ownKeys.some(key =>
            key.startsWith("__reactProps$") ||
            key.startsWith("__reactFiber$") ||
            key.startsWith("__reactInternalInstance$")
          )
        ) {
          continue;
        }

        reactBearingNodes++;

        scanElement(
          el,
          1700,
          `global-reel-child-${i}`
        );

        const exactCount =
          candidates.filter(candidate => candidate.exactExpectedReel).length;

        if (exactCount >= 4) {
          break;
        }

        if (reactBearingNodes >= 2500) {
          break;
        }
      }
    }

    if (expectedReelID) {
      const exactReelCandidates =
        candidates.filter(candidate => candidate.exactExpectedReel || candidate.postID === expectedReelID);

      if (exactReelCandidates.length) {
        exactReelCandidates.sort((a, b) => b.score - a.score);
        return exactReelCandidates[0];
      }

      return null;
    }

    // Fallback: If no candidate was found from the local container,
    // or if we are in a photo/media viewer, inspect visible dialogs and React components
    if (!scopedPost && (!candidates.length || isPhotoOrMediaViewer)) {
      const topContainers = [
        ...document.querySelectorAll('[role="dialog"], [data-pagelet*="MediaViewer"], [data-pagelet*="Photo"], [data-pagelet*="Feedback"]')
      ];
      for (let i = 0; i < topContainers.length; i++) {
        scanElement(topContainers[i], isPhotoOrMediaViewer ? 1200 : 800, `global-container-${i}`);
      }

      if (!candidates.length) {
        const allNodes = document.querySelectorAll("*");
        const globalLimit = Math.min(allNodes.length, 6000);
        let scanned = 0;

        for (let i = 0; i < globalLimit; i++) {
          const el = allNodes[i];
          const ownKeys = Object.getOwnPropertyNames(el);

          if (
            ownKeys.some(key =>
              key.startsWith("__reactProps$") ||
              key.startsWith("__reactFiber$") ||
              key.startsWith("__reactInternalInstance$")
            )
          ) {
            scanned++;
            scanElement(el, isPhotoOrMediaViewer ? 1100 : 750, `global-react-${i}`);
            if (scanned >= 500) break;
          }
        }
      }
    }

    candidates.sort((a, b) => b.score - a.score);
    const best = candidates[0] || null;
    if (!best) {
      const hint = [...permalinkHints.values()].sort((a, b) => b.score - a.score)[0];
      return hint ? {
        permalinkHint: hint.permalink,
        source: `${hint.source}:outer-permalink-hint`
      } : null;
    }
    return {
      ...best,
      alternatives: candidates.slice(1, 7).map(candidate => ({
        feedbackID: candidate.feedbackID,
        postID: candidate.postID,
        source: candidate.source
      }))
    };
  }

  function resolveActiveReelFromPageDOM(resolveKey) {
    if (!resolveKey) return null;

    const marker = [...document.querySelectorAll("[data-fbvr-resolve-key]")]
      .find(el => el.getAttribute("data-fbvr-resolve-key") === resolveKey);

    const markedRoot = [...document.querySelectorAll("[data-fbvr-resolve-root-key]")]
      .find(el => el.getAttribute("data-fbvr-resolve-root-key") === resolveKey);

    if (!marker && !markedRoot) return null;

    const reelScores = new Map();

    function addReelID(
      rawID,
      score,
      source,
      identityPriority = 0
    ) {
      const reelID = String(rawID || "");
      if (!/^\d{6,}$/.test(reelID)) return;

      const old = reelScores.get(reelID);

      // IMPORTANT:
      // Facebook can leave a stale nested /reel/<old-id> URL in the React
      // ancestry of the CURRENT playing video after swiping.
      //
      // The user's Reel-2 diagnostic proved:
      //
      //   playing video direct ID = 1785459186168761   <-- CURRENT
      //   stale nested Reel URL   = 1768146891216798   <-- OLD/RELATED
      //
      // v1.4.40 let URL evidence receive a larger bonus than a direct video
      // identity, so the stale URL could win.
      //
      // Rank identity TYPE before geometric score:
      //   3 = direct video/VK identity
      //   2 = explicit video-id field
      //   1 = Reel URL
      //   0 = weak fallback
      if (
        !old ||
        identityPriority > old.identityPriority ||
        (
          identityPriority === old.identityPriority &&
          score > old.score
        )
      ) {
        reelScores.set(reelID, {
          reelID,
          score,
          source,
          identityPriority
        });
      }
    }

    function inspectString(value, score, source) {
      if (typeof value !== "string" || !value) return;

      const urlMatches =
        value.match(/\/reel\/(\d{6,})(?:[/?#]|$)/ig) || [];

      for (const matchText of urlMatches) {
        const match =
          matchText.match(/\/reel\/(\d{6,})/i);
        if (match) {
          addReelID(
            match[1],
            score + 250,
            `${source}:reel-url`,
            1
          );
        }
      }

      // Reel video identity. Safe to use only to identify WHICH Reel is
      // active; it is never used directly as a reshare feedback/post ID.
      try {
        const padded =
          value + "=".repeat((4 - (value.length % 4)) % 4);

        const decoded = atob(
          padded.replace(/-/g, "+").replace(/_/g, "/")
        );

        const vk =
          decoded.match(/^S:_I\d+:VK:(\d{6,})$/);

        if (vk) {
          addReelID(
            vk[1],
            score + 2200,
            `${source}:vk-id`,
            3
          );
        }
      } catch (_) {}
    }

    const skipKeys = new Set([
      "return",
      "child",
      "sibling",
      "alternate",
      "stateNode",
      "_debugOwner",
      "_debugInfo",
      "_debugStack",
      "dependencies",
      "updateQueue"
    ]);

    function scanObject(value, score, source, depth = 0, keyHint = "", state = null) {
      if (!state) {
        state = {
          seen: new WeakSet(),
          visited: 0,
          maxVisited: 14000
        };
      }

      if (state.visited >= state.maxVisited || depth > 10) return;

      if (typeof value === "string") {
        inspectString(value, score - depth * 2, source);
        return;
      }

      if (typeof value === "number" || typeof value === "bigint") {
        const key = String(keyHint || "");
        if (/^(?:video_?id|videoID)$/i.test(key)) {
          addReelID(
            value,
            score + 1800 - depth * 2,
            `${source}:${key}`,
            2
          );
        }
        return;
      }

      if (!value || typeof value !== "object") return;
      if (state.seen.has(value)) return;
      state.seen.add(value);
      state.visited++;

      const directVideoIDs = [
        value?.associated_video?.id,
        value?.video?.id,
        value?.media?.id,
        value?.video_id,
        value?.videoID
      ];

      for (const id of directVideoIDs) {
        addReelID(
          id,
          score + 2600 - depth * 2,
          `${source}:direct-video`,
          3
        );
      }

      const directURLs = [
        value?.url,
        value?.permalink_url,
        value?.comet_permalink_url,
        value?.shareable_from_perspective_of_feed_ufi?.url
      ];

      for (const url of directURLs) {
        // URL evidence is useful, but must never outrank the video identity
        // attached to the currently playing <video>.
        inspectString(
          url,
          score + 150 - depth * 2,
          `${source}:direct-url`
        );
      }

      if (Array.isArray(value)) {
        const limit = Math.min(value.length, 100);
        for (let i = 0; i < limit; i++) {
          scanObject(value[i], score, source, depth + 1, keyHint, state);
        }
        return;
      }

      const entries = Object.entries(value);
      const limit = Math.min(entries.length, 140);

      for (let i = 0; i < limit; i++) {
        const [key, child] = entries[i];
        if (skipKeys.has(key)) continue;
        if (/^(?:on[A-Z]|ref)$/i.test(key)) continue;

        scanObject(
          child,
          score,
          source,
          depth + 1,
          key,
          state
        );
      }
    }

    function elementVisibilityBonus(el) {
      if (!(el instanceof HTMLElement)) return 0;

      const rect = el.getBoundingClientRect();
      const style = getComputedStyle(el);

      if (
        rect.width <= 0 ||
        rect.height <= 0 ||
        style.display === "none" ||
        style.visibility === "hidden" ||
        Number(style.opacity || 1) <= 0
      ) {
        return -1200;
      }

      const visible =
        rect.bottom > 0 &&
        rect.top < innerHeight &&
        rect.right > 0 &&
        rect.left < innerWidth;

      if (!visible) return -500;

      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const dx = Math.abs(centerX - innerWidth / 2);
      const dy = Math.abs(centerY - innerHeight / 2);

      return 1600 - Math.min(900, (dx + dy) * 0.25);
    }

    function scanElement(el, baseScore, label) {
      if (!(el instanceof Element)) return;

      const score =
        baseScore + elementVisibilityBonus(el);

      for (const attr of el.getAttributeNames()) {
        inspectString(
          el.getAttribute(attr) || "",
          score,
          `${label}:attr:${attr}`
        );
      }

      const ownKeys = Object.getOwnPropertyNames(el);

      for (const key of ownKeys) {
        if (
          !key.startsWith("__reactProps$") &&
          !key.startsWith("__reactFiber$") &&
          !key.startsWith("__reactInternalInstance$")
        ) {
          continue;
        }

        let value;
        try {
          value = el[key];
        } catch (_) {
          continue;
        }

        if (
          key.startsWith("__reactFiber$") ||
          key.startsWith("__reactInternalInstance$")
        ) {
          scanObject(value?.memoizedProps, score, `${label}:fiber:props`);
          scanObject(value?.pendingProps, score - 5, `${label}:fiber:pending`);
          scanObject(value?.memoizedState, score - 25, `${label}:fiber:state`);
        } else {
          scanObject(value, score, `${label}:reactProps`);
        }
      }
    }

    // 1. The clicked/current native Share item and its ancestors are strongest.
    if (marker) {
      let cur = marker;
      for (let depth = 0; cur && depth < 20; depth++, cur = cur.parentElement) {
        scanElement(
          cur,
          7000 - depth * 120,
          `active-marker-up-${depth}`
        );
      }
    }

    // 2. Find the visible video that belongs to the same Reel viewer/dialog.
    const dialog =
      marker?.closest?.('[role="dialog"]') ||
      markedRoot?.closest?.('[role="dialog"]') ||
      null;

    const videoScope =
      dialog ||
      markedRoot ||
      document;

    const videos =
      [...videoScope.querySelectorAll?.("video") || []]
        .map(video => {
          const rect = video.getBoundingClientRect();
          const style = getComputedStyle(video);
          const visible =
            rect.width > 0 &&
            rect.height > 0 &&
            style.display !== "none" &&
            style.visibility !== "hidden" &&
            Number(style.opacity || 1) > 0 &&
            rect.bottom > 0 &&
            rect.top < innerHeight &&
            rect.right > 0 &&
            rect.left < innerWidth;

          if (!visible) return null;

          const area =
            Math.max(0, Math.min(rect.right, innerWidth) - Math.max(rect.left, 0)) *
            Math.max(0, Math.min(rect.bottom, innerHeight) - Math.max(rect.top, 0));

          const playingBonus = video.paused ? 0 : 100000000;

          return {
            video,
            score: playingBonus + area
          };
        })
        .filter(Boolean)
        .sort((a, b) => b.score - a.score);

    const activeVideo = videos[0]?.video || null;

    if (activeVideo) {
      let cur = activeVideo;
      for (let depth = 0; cur && depth < 14; depth++, cur = cur.parentElement) {
        scanElement(
          cur,
          9000 - depth * 140,
          `active-video-up-${depth}`
        );
      }
    }

    // 3. Scan the visible Reel dialog/root. Facebook may attach the VK/video
    // identity to a sibling component rather than directly to <video>.
    const localScope =
      dialog ||
      markedRoot ||
      marker?.parentElement ||
      null;

    if (localScope instanceof Element) {
      scanElement(localScope, 6200, "active-reel-scope");

      const nodes = localScope.querySelectorAll("*");
      const limit = Math.min(nodes.length, 2200);
      let reactNodes = 0;

      for (let i = 0; i < limit; i++) {
        const el = nodes[i];
        const ownKeys = Object.getOwnPropertyNames(el);

        if (
          !ownKeys.some(key =>
            key.startsWith("__reactProps$") ||
            key.startsWith("__reactFiber$") ||
            key.startsWith("__reactInternalInstance$")
          )
        ) {
          continue;
        }

        reactNodes++;
        scanElement(el, 5000, `active-scope-child-${i}`);

        if (reactNodes >= 900) break;
      }
    }

    const ranked =
      [...reelScores.values()]
        .sort((a, b) =>
          (
            b.identityPriority -
            a.identityPriority
          ) ||
          (
            b.score -
            a.score
          )
        );

    // URL is a useful FALLBACK only. While swiping, Facebook can briefly keep
    // the first Reel's route even though the visible player/rail has advanced.
    const urlReelID =
      (
        String(location.pathname || "")
          .match(/^\/reel\/(\d{6,})(?:[/?#]|$)/i) ||
        []
      )[1] ||
      "";

    const activeReelID =
      ranked[0]?.reelID ||
      urlReelID;

    if (!activeReelID) return null;

    const resolved =
      resolveFeedbackFromPageDOM(
        resolveKey,
        activeReelID
      );

    if (!resolved?.feedbackID || !resolved?.postID) {
      return null;
    }

    return {
      ...resolved,
      reelID: activeReelID,
      source: resolved.source || `active-visible-reel:${ranked[0]?.source || "url-fallback"}`
    };
  }

  window.addEventListener("message", async (event) => {
    if (event.source !== window) return;
    if (typeof event.data !== "string") return;
    if (!event.data.startsWith(FBVR_REQUEST_PREFIX)) return;

    let msg;

    try {
      // JSON.parse runs in Facebook's own page realm because this bridge is
      // executed as an ordinary page <script>. The resulting objects therefore
      // are NOT WebExtension Xray wrappers.
      msg = JSON.parse(
        event.data.slice(FBVR_REQUEST_PREFIX.length)
      );
    } catch (_) {
      return;
    }

    if (!msg || msg.source !== "FB_VISIBLE_RESHARES_CONTENT") return;

    const requestId = msg.requestId;

    try {
      let payload;
      if (msg.type === "LOAD_INITIAL") {
        payload = await loadInitial(msg.feedbackID);
      } else if (msg.type === "LOAD_NEXT") {
        payload = await loadNext(msg.feedbackID, msg.cursor);
      } else if (msg.type === "LOAD_DETAILS") {
        payload = await loadStoryDetails(msg.storyID, msg.postID);
      } else if (msg.type === "LOAD_REPLIES") {
        payload = await loadReplies(
          msg.feedbackID,
          msg.expansionToken,
          msg.cursor || null,
          msg.expectedCount ?? null
        );
      } else if (msg.type === "LOAD_POST_REACTION_TOOLTIP") {
        payload = await loadPostReactionTooltip(
          msg.feedbackTargetID,
          msg.reactionID
        );
      } else if (msg.type === "LOAD_COMMENT_REACTION_TOOLTIP") {
        payload = await loadCommentReactionTooltip(
          msg.feedbackTargetID
        );
      } else if (msg.type === "RESOLVE_DOM_TARGET") {
        payload = resolveFeedbackFromPageDOM(
          msg.resolveKey,
          msg.expectedReelID || ""
        );
      } else if (msg.type === "RESOLVE_ACTIVE_REEL") {
        payload = resolveActiveReelFromPageDOM(
          msg.resolveKey
        );
      } else if (msg.type === "RESOLVE_CURRENT_REEL") {
        payload = resolveFeedbackFromPageDOM(
          "",
          msg.expectedReelID || ""
        );
      } else {
        return;
      }

      // Cross into the extension realm as a primitive string only.
      // content.js JSON.parse()s it into extension-owned arrays/objects before
      // any rendering, sorting, pagination, comment expansion, etc.
      window.postMessage(
        FBVR_RESPONSE_PREFIX +
        JSON.stringify({
          source: "FB_VISIBLE_RESHARES_BRIDGE",
          requestId,
          ok: true,
          payload
        }),
        "*"
      );
    } catch (error) {
      window.postMessage(
        FBVR_RESPONSE_PREFIX +
        JSON.stringify({
          source: "FB_VISIBLE_RESHARES_BRIDGE",
          requestId,
          ok: false,
          error: String(error?.message || error)
        }),
        "*"
      );
    }
  });
})();
