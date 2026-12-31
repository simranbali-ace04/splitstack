import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Save, UserPlus } from "lucide-react";
import Alert from "../ui/Alert.jsx";
import Avatar from "../ui/Avatar.jsx";
import Badge from "../ui/Badge.jsx";
import Button from "../ui/Button.jsx";
import Input from "../ui/Input.jsx";
import Modal from "../ui/Modal.jsx";
import MemberPicker from "./MemberPicker.jsx";
import {
  addGroupMembers,
  updateGroupName,
} from "../../services/groupService.js";
import {
  getEntityId,
  getUserDisplayName,
  getUserMeta,
} from "../../utils/groupUtils.js";

const MAX_GROUP_NAME_LENGTH = 100;

function validateGroupName(value) {
  const trimmed = String(value || "").trim();
  if (!trimmed) {
    return { trimmed, error: "Group name is required." };
  }
  if (trimmed.length > MAX_GROUP_NAME_LENGTH) {
    return {
      trimmed,
      error: `Group name must be ${MAX_GROUP_NAME_LENGTH} characters or fewer.`,
    };
  }
  return { trimmed, error: "" };
}

function ManageGroupModal({
  open,
  group,
  members = [],
  currentUserId,
  onClose,
  onGroupUpdated,
}) {
  const [name, setName] = useState("");
  const [selectedMembers, setSelectedMembers] = useState([]);
  const [pickerResetKey, setPickerResetKey] = useState(0);

  const [nameError, setNameError] = useState("");
  const [nameSubmitError, setNameSubmitError] = useState("");
  const [nameSuccess, setNameSuccess] = useState("");
  const [isSavingName, setIsSavingName] = useState(false);

  const [membersError, setMembersError] = useState("");
  const [membersSubmitError, setMembersSubmitError] = useState("");
  const [membersSuccess, setMembersSuccess] = useState("");
  const [isAddingMembers, setIsAddingMembers] = useState(false);

  const savingRef = useRef(false);
  const addingRef = useRef(false);
  const mountedRef = useRef(true);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    savingRef.current = false;
    addingRef.current = false;
    setName(group?.name || "");
    setSelectedMembers([]);
    setPickerResetKey((key) => key + 1);
    setNameError("");
    setNameSubmitError("");
    setNameSuccess("");
    setIsSavingName(false);
    setMembersError("");
    setMembersSubmitError("");
    setMembersSuccess("");
    setIsAddingMembers(false);
  }, [open, group?._id]);

  const existingMemberIds = useMemo(
    () => members.map((member) => String(member._id || "")).filter(Boolean),
    [members],
  );

  const handleClose = useCallback(() => {
    if (savingRef.current || addingRef.current) return;
    onCloseRef.current?.();
  }, []);

  function handleNameChange(event) {
    setName(event.target.value);
    if (nameError) setNameError("");
    if (nameSubmitError) setNameSubmitError("");
    if (nameSuccess) setNameSuccess("");
  }

  async function handleSaveName(event) {
    event.preventDefault();
    if (savingRef.current) return;

    const { trimmed, error } = validateGroupName(name);
    if (error) {
      setNameError(error);
      setNameSubmitError("");
      setNameSuccess("");
      return;
    }

    savingRef.current = true;
    setIsSavingName(true);
    setNameError("");
    setNameSubmitError("");
    setNameSuccess("");

    try {
      const response = await updateGroupName(group._id, { name: trimmed });
      const updatedGroup = response?.group;
      if (!updatedGroup?._id) {
        throw new Error("The server returned an unexpected group response.");
      }

      onGroupUpdated?.(updatedGroup);
      if (mountedRef.current) {
        setName(updatedGroup.name || trimmed);
        setNameSuccess("Group name updated successfully.");
      }
    } catch (error) {
      if (mountedRef.current) {
        setNameSubmitError(
          error?.message || "Unable to update the group name. Please try again.",
        );
      }
    } finally {
      savingRef.current = false;
      if (mountedRef.current) setIsSavingName(false);
    }
  }

  async function handleAddMembers() {
    if (addingRef.current) return;

    if (selectedMembers.length === 0) {
      setMembersError("Select at least one member to add.");
      setMembersSubmitError("");
      setMembersSuccess("");
      return;
    }

    addingRef.current = true;
    setIsAddingMembers(true);
    setMembersError("");
    setMembersSubmitError("");
    setMembersSuccess("");

    try {
      const response = await addGroupMembers(
        group._id,
        selectedMembers.map((member) => String(member._id)),
      );
      const updatedGroup = response?.group;
      if (!updatedGroup?._id) {
        throw new Error("The server returned an unexpected group response.");
      }

      onGroupUpdated?.(updatedGroup, { refreshBalances: true });
      if (mountedRef.current) {
        setSelectedMembers([]);
        setPickerResetKey((key) => key + 1);
        setMembersSuccess("Members added successfully.");
      }
    } catch (error) {
      if (mountedRef.current) {
        setMembersSubmitError(
          error?.message || "Unable to add members. Please try again.",
        );
      }
    } finally {
      addingRef.current = false;
      if (mountedRef.current) setIsAddingMembers(false);
    }
  }

  const isBusy = isSavingName || isAddingMembers;

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Manage group"
      description="Update the group name or add new people to this ledger."
      size="md"
      footer={
        <div className="flex justify-end">
          <Button
            type="button"
            variant="secondary"
            onClick={handleClose}
            disabled={isBusy}
          >
            Close
          </Button>
        </div>
      }
    >
      <div className="space-y-6">
        <form onSubmit={handleSaveName} noValidate className="space-y-3">
          <div>
            <p className="financial text-[10px] font-semibold uppercase tracking-[0.16em] text-coral">
              Group details
            </p>
            <h3 className="mt-0.5 text-sm font-extrabold tracking-tight text-ink">
              Group name
            </h3>
          </div>

          {nameSubmitError ? (
            <Alert variant="error">{nameSubmitError}</Alert>
          ) : null}
          {nameSuccess ? (
            <Alert variant="success">{nameSuccess}</Alert>
          ) : null}

          <Input
            label="Group name"
            name="name"
            type="text"
            autoComplete="off"
            value={name}
            onChange={handleNameChange}
            error={nameError}
            disabled={isSavingName}
            maxLength={MAX_GROUP_NAME_LENGTH}
            data-autofocus
          />

          <div className="flex justify-end">
            <Button
              type="submit"
              loading={isSavingName}
              loadingLabel="Saving…"
              leftIcon={<Save className="size-4" aria-hidden="true" />}
              disabled={isAddingMembers}
            >
              Save name
            </Button>
          </div>
        </form>

        <div className="space-y-4 border-t border-dashed border-line pt-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="financial text-[10px] font-semibold uppercase tracking-[0.16em] text-coral">
                People
              </p>
              <h3 className="mt-0.5 text-sm font-extrabold tracking-tight text-ink">
                Existing members
              </h3>
            </div>
            <Badge variant="neutral" size="sm">
              {members.length} {members.length === 1 ? "member" : "members"}
            </Badge>
          </div>

          {members.length === 0 ? (
            <p className="text-sm leading-6 text-muted">
              No member records were returned for this group.
            </p>
          ) : (
            <ul
              aria-label="Existing group members"
              className="max-h-52 overflow-y-auto rounded-[2px] border border-dashed border-line bg-paper px-3"
            >
              {members.map((member) => {
                const isCurrentUser =
                  Boolean(currentUserId) &&
                  member._id === String(currentUserId);
                const isAdmin =
                  member.role === "admin" ||
                  (Boolean(member._id) &&
                    getEntityId(group?.createdBy) === member._id);

                return (
                  <li
                    key={member.key || member._id}
                    className="flex items-center gap-2.5 border-b border-dashed border-line py-2.5 first:pt-2.5 last:border-b-0 last:pb-2.5"
                  >
                    <Avatar name={getUserDisplayName(member)} size="xs" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="truncate text-sm font-semibold text-ink">
                          {getUserDisplayName(member)}
                        </p>
                        {isCurrentUser ? (
                          <Badge variant="coral" size="sm">
                            You
                          </Badge>
                        ) : null}
                      </div>
                      <p
                        title={getUserMeta(member)}
                        className="financial mt-0.5 truncate text-[10px] text-muted"
                      >
                        {getUserMeta(member)}
                      </p>
                    </div>
                    <Badge variant={isAdmin ? "coral" : "neutral"} size="sm">
                      {isAdmin ? "Admin" : "Member"}
                    </Badge>
                  </li>
                );
              })}
            </ul>
          )}

          <div className="space-y-3 border-t border-dashed border-line pt-4">
            <div>
              <h3 className="text-sm font-extrabold tracking-tight text-ink">
                Add members
              </h3>
              <p className="mt-0.5 text-xs leading-5 text-muted">
                New members join with the member role.
              </p>
            </div>

            {membersSubmitError ? (
              <Alert variant="error">{membersSubmitError}</Alert>
            ) : null}
            {membersSuccess ? (
              <Alert variant="success">{membersSuccess}</Alert>
            ) : null}

            <MemberPicker
              key={pickerResetKey}
              selectedMembers={selectedMembers}
              onChange={(nextMembers) => {
                setSelectedMembers(nextMembers);
                if (membersError) setMembersError("");
                if (membersSubmitError) setMembersSubmitError("");
                if (membersSuccess) setMembersSuccess("");
              }}
              disabled={isAddingMembers}
              excludedMemberIds={existingMemberIds}
              label="Add members"
              optional={false}
              helpText="Search by name or email. Existing members are already in the group."
            />

            {membersError ? (
              <p
                role="alert"
                className="text-xs font-medium text-negative"
              >
                {membersError}
              </p>
            ) : null}

            <div className="flex justify-end">
              <Button
                type="button"
                onClick={handleAddMembers}
                loading={isAddingMembers}
                loadingLabel="Adding members…"
                leftIcon={<UserPlus className="size-4" aria-hidden="true" />}
                disabled={isSavingName}
              >
                Add members
              </Button>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}

export default ManageGroupModal;
