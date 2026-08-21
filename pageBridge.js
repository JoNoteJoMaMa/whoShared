
(() => {
  if (window.__FB_VISIBLE_RESHARES_BRIDGE__) return;
  window.__FB_VISIBLE_RESHARES_BRIDGE__ = true;

  // Facebook persisted GraphQL query IDs captured on 2026-08-20.
  // If Facebook changes them later, update only these two values.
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
    return text
      .split("\n")
      .map(x => x.trim())
      .filter(Boolean)
      .map(x => {
        try { return JSON.parse(x); }
        catch { return null; }
      })
      .filter(Boolean);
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
      null;

    return actor ? {
      name: actor.name || "(unknown)",
      profile: actor.url || actor.profile_url || "",
      user_id: actor.id || "",
      avatar:
        actor?.profile_picture?.uri ||
        story?.comet_sections?.actor_photo?.story?.actors?.[0]?.profile_picture?.uri ||
        ""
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

  function normalizeFeedback(node) {
    // Prefer the exact UFI summary for the OUTER reshare story. This is the
    // same section that drives Facebook's native reaction/comment/share row.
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

    const reactions = firstFinite(
      feedback?.reaction_count?.count,
      feedback?.reaction_count,
      feedback?.i18n_reaction_count,
      feedback?.reactors?.count_reduced,
      sumTopReactionCounts(feedback?.top_reactions)
    );

    const comments = firstFinite(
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

    const shares = firstFinite(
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
      reactionBreakdown: reactionBreakdown(feedback?.top_reactions)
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

    function walk(value, path = "", depth = 0) {
      if (!value || typeof value !== "object" || depth > 35) return;
      if (visited.has(value)) return;
      visited.add(value);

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
          value?.post_id
        ].filter(Boolean).map(String);

        if (postID && ids.includes(String(postID))) score += 250;
        if (counts.reactions !== null) score += 12;
        if (counts.comments !== null) score += 12;
        if (counts.shares !== null) score += 12;

        if (/attached_story/i.test(path)) score -= 100;
        if (/ufi|summary_and_actions/i.test(path)) score += 35;

        candidates.push({ ...counts, score });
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
    candidates.sort((a, b) => b.score - a.score);

    return candidates[0] || {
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

  async function loadInitial(feedbackID) {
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

    let edges = [];
    let pageInfo = null;

    for (const chunk of chunks) {
      const r = chunk?.data?.feedback?.reshares;
      if (!r) continue;
      if (Array.isArray(r.edges)) edges.push(...r.edges);
      if (r.page_info) pageInfo = r.page_info;
    }

    return {
      rows: edges.map(normalizeEdge),
      cursor: pageInfo?.end_cursor || null,
      hasNextPage: !!pageInfo?.has_next_page
    };
  }

  async function loadNext(feedbackID, cursor) {
    const variables = {
      count: 1,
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

    let edges = [];
    let pageInfo = null;

    for (const chunk of chunks) {
      const r = chunk?.data?.node?.reshares;
      if (!r) continue;
      if (Array.isArray(r.edges)) edges.push(...r.edges);
      if (r.page_info) pageInfo = r.page_info;
    }

    return {
      rows: edges.map(normalizeEdge),
      cursor: pageInfo?.end_cursor || null,
      hasNextPage: !!pageInfo?.has_next_page
    };
  }


  function resolveFeedbackFromPageDOM(resolveKey) {
    if (!resolveKey) return null;

    const marker = [...document.querySelectorAll("[data-fbvr-resolve-key]")]
      .find(el => el.getAttribute("data-fbvr-resolve-key") === resolveKey);

    const markedRoot = [...document.querySelectorAll("[data-fbvr-resolve-root-key]")]
      .find(el => el.getAttribute("data-fbvr-resolve-root-key") === resolveKey);

    if (!marker && !markedRoot) return null;

    const candidates = [];
    const seenCandidateKeys = new Set();

    function feedbackFromString(value, score, source) {
      if (typeof value !== "string") return;

      const matches = value.match(/ZmVlZGJhY2s6[0-9A-Za-z+/=_-]{8,}/g) || [];

      for (const raw of matches) {
        try {
          const padded = raw + "=".repeat((4 - (raw.length % 4)) % 4);
          const decoded = atob(padded.replace(/-/g, "+").replace(/_/g, "/"));
          const m = decoded.match(/^feedback:(\d{8,})$/);

          if (!m) continue;

          const key = `feedback:${m[1]}`;
          if (seenCandidateKeys.has(key)) continue;
          seenCandidateKeys.add(key);

          candidates.push({
            feedbackID: raw,
            postID: m[1],
            score,
            source
          });
        } catch (_) {}
      }
    }

    function postFromURL(value, score, source) {
      if (typeof value !== "string") return;

      let m =
        value.match(/\/groups\/[^/?#]+\/posts\/(\d{8,})(?:[/?#]|$)/i) ||
        value.match(/\/groups\/[^/?#]+\/permalink\/(\d{8,})(?:[/?#]|$)/i) ||
        value.match(/\/posts\/(\d{8,})(?:[/?#]|$)/i) ||
        value.match(/\/permalink\/(\d{8,})(?:[/?#]|$)/i) ||
        value.match(/[?&]story_fbid=(\d{8,})/i);

      if (!m) return;

      const postID = m[1];
      const key = `post:${postID}`;
      if (seenCandidateKeys.has(key)) return;
      seenCandidateKeys.add(key);

      candidates.push({
        feedbackID: btoa(`feedback:${postID}`),
        postID,
        permalink: value,
        score,
        source
      });
    }

    function numericPostCandidate(value, keyHint, score, source) {
      const key = String(keyHint || "");
      if (!/^(?:post_?id|postID|story_fbid|top_level_post_id|share_fbid)$/i.test(key)) {
        return;
      }

      const id = String(value ?? "");
      if (!/^\d{8,}$/.test(id)) return;

      const candidateKey = `post:${id}`;
      if (seenCandidateKeys.has(candidateKey)) return;
      seenCandidateKeys.add(candidateKey);

      candidates.push({
        feedbackID: btoa(`feedback:${id}`),
        postID: id,
        score,
        source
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

    function scanObject(value, score, source, depth = 0, keyHint = "", state = null) {
      if (!state) {
        state = {
          seen: new WeakSet(),
          visited: 0,
          maxVisited: 18000
        };
      }

      if (state.visited >= state.maxVisited || depth > 11) return;

      if (typeof value === "string") {
        feedbackFromString(value, score - depth * 2, source);
        postFromURL(value, score - 40 - depth * 2, source);
        numericPostCandidate(value, keyHint, score - 60 - depth * 2, source);
        return;
      }

      if (typeof value === "number" || typeof value === "bigint") {
        numericPostCandidate(value, keyHint, score - 60 - depth * 2, source);
        return;
      }

      if (!value || typeof value !== "object") return;
      if (state.seen.has(value)) return;
      state.seen.add(value);
      state.visited++;

      if (Array.isArray(value)) {
        const limit = Math.min(value.length, 100);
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

    function scanElement(el, baseScore, label) {
      if (!(el instanceof Element)) return;

      for (const attr of el.getAttributeNames()) {
        const value = el.getAttribute(attr) || "";
        feedbackFromString(value, baseScore, `${label}:attr:${attr}`);
        postFromURL(value, baseScore - 20, `${label}:attr:${attr}`);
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

        if (key.startsWith("__reactFiber$") || key.startsWith("__reactInternalInstance$")) {
          scanObject(
            value?.memoizedProps,
            baseScore,
            `${label}:fiber:props`
          );
          scanObject(
            value?.pendingProps,
            baseScore - 5,
            `${label}:fiber:pending`
          );
          scanObject(
            value?.memoizedState,
            baseScore - 20,
            `${label}:fiber:state`
          );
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

    // Exact marker + its ancestor chain gets the highest score.
    if (marker) {
      let cur = marker;
      for (let depth = 0; cur && depth < 20; depth++, cur = cur.parentElement) {
        scanElement(cur, 1200 - depth * 25, `marker-up-${depth}`);
      }
    }

    // Also inspect the marked content-script root and the nearest article.
    if (markedRoot) {
      scanElement(markedRoot, 1080, "marked-root");
    }

    const article =
      marker?.closest?.('[role="article"]') ||
      markedRoot?.closest?.('[role="article"]') ||
      null;

    if (article) {
      scanElement(article, 1100, "article");

      // React story data is sometimes attached to a child/header node rather
      // than to the action-bar ancestor. Inspect a bounded set of nodes inside
      // this exact article only.
      const nodes = article.querySelectorAll("*");
      const limit = Math.min(nodes.length, 700);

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
          scanElement(el, 900, `article-child-${i}`);
        }

        if (el instanceof HTMLAnchorElement && el.href) {
          postFromURL(el.href, 980, `article-link-${i}`);
        }
      }
    }

    // Public-group pages do not always expose role=article. Use the marked
    // root plus a few bounded ancestors as a final local scan.
    let scope = markedRoot || marker;
    for (let depth = 0; scope && depth < 6; depth++, scope = scope.parentElement) {
      if (!(scope instanceof Element)) continue;

      const shareCount =
        scope.querySelectorAll?.('[data-ad-rendering-role="share_button"]').length || 0;

      if (shareCount > 4) break;

      const links = scope.querySelectorAll?.("a[href]") || [];
      const limit = Math.min(links.length, 120);

      for (let i = 0; i < limit; i++) {
        postFromURL(
          links[i].href || "",
          920 - depth * 20,
          `scope-${depth}-link-${i}`
        );
      }
    }

    candidates.sort((a, b) => b.score - a.score);
    return candidates[0] || null;
  }

  window.addEventListener("message", async (event) => {
    if (event.source !== window) return;
    const msg = event.data;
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
        payload = resolveFeedbackFromPageDOM(msg.resolveKey);
      } else {
        return;
      }

      window.postMessage({
        source: "FB_VISIBLE_RESHARES_BRIDGE",
        requestId,
        ok: true,
        payload
      }, "*");
    } catch (error) {
      window.postMessage({
        source: "FB_VISIBLE_RESHARES_BRIDGE",
        requestId,
        ok: false,
        error: String(error?.message || error)
      }, "*");
    }
  });
})();
